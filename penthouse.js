// penthouse.js -- a penthouse high over a procedurally generated city, in mixed reality: your room is the penthouse, a light lock leads out to the rest of the floor, and an elevator runs down to the street, where the city goes on in every direction. Built into penthouse.html by build.py.
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, stencil: true }); renderer.localClippingEnabled = true; renderer.setClearColor(0x000000, 0); renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.xr.enabled = true; document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.01, 2500), rig = new THREE.Group(); rig.add(camera); scene.add(rig); camera.position.set(0, 1.6, 6);
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clampN = THREE.MathUtils.clamp, lerpN = THREE.MathUtils.lerp, sstep = (x, a, b) => { const t = clampN((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function hash(i, j, k = 0) { let h = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul((k | 0) + 7919, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
const HEMI = new THREE.HemisphereLight(0xf4f8ff, 0x404650, 1.4); scene.add(HEMI); const SUN = new THREE.DirectionalLight(0xffffff, 2.2); SUN.position.set(3, 8, 4); scene.add(SUN); const FILL = new THREE.DirectionalLight(0xc8d8ff, 0.8); FILL.position.set(-4, 3, -3); scene.add(FILL);
// many small shapes into one mesh, keeping their texture coordinates (the melanoma one dropped them: a city needs them for its windows)
function mergeGeos(list) {
  // some of three's shapes come with an index and some (the polyhedra, used for the trees) do not: give the bare ones one, then merge
  const L = list.map(g => { if (g.index) return g; const n = g.attributes.position.count, idx = new Uint32Array(n);
    for (let k = 0; k < n; k++) idx[k] = k; g.setIndex(new THREE.BufferAttribute(idx, 1)); return g; });
  let nv = 0, ni = 0, anyC = false; for (const g of L) { nv += g.attributes.position.count; ni += g.index.count; if (g.attributes.color) anyC = true; }
  const P = new Float32Array(nv * 3), Nn = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni);
  // the colour each piece carries must come through the merge: dropping it left every building black in daylight, lit only by its own windows
  const C = anyC ? new Float32Array(nv * 3).fill(1) : null; let ov = 0, oi = 0;
  for (const g of L) { P.set(g.attributes.position.array, ov * 3); Nn.set(g.attributes.normal.array, ov * 3);
    if (g.attributes.uv) U.set(g.attributes.uv.array, ov * 2);
    if (C && g.attributes.color) C.set(g.attributes.color.array, ov * 3);
    const gi = g.index.array; for (let k = 0; k < gi.length; k++) I[oi + k] = gi[k] + ov; ov += g.attributes.position.count; oi += gi.length; g.dispose(); }
  const m = new THREE.BufferGeometry(); m.setAttribute("position", new THREE.BufferAttribute(P, 3));
  m.setAttribute("normal", new THREE.BufferAttribute(Nn, 3)); m.setAttribute("uv", new THREE.BufferAttribute(U, 2));
  if (C) m.setAttribute("color", new THREE.BufferAttribute(C, 3));
  m.setIndex(new THREE.BufferAttribute(I, 1)); m.computeBoundingSphere(); return m; }
// ---------- the frame: coordinates, the clock, messages ----------
// World coordinates are the city's, in metres, y up, the street at y 0. Your penthouse is on the top floor of the tower at the origin.
const ROOM = { walls: [], H: 3.05, cx: 0, cz: 0, src: "the default 4 m room" };
function setBoxRoom(cx, cz, w, d) { ROOM.walls = [{ a: [cx - w / 2, cz - d / 2], b: [cx + w / 2, cz - d / 2], n: [0, 1] }, { a: [cx + w / 2, cz - d / 2], b: [cx + w / 2, cz + d / 2], n: [-1, 0] }, { a: [cx + w / 2, cz + d / 2], b: [cx - w / 2, cz + d / 2], n: [0, -1] }, { a: [cx - w / 2, cz + d / 2], b: [cx - w / 2, cz - d / 2], n: [1, 0] }]; ROOM.cx = cx; ROOM.cz = cz; }
setBoxRoom(0, 0, 4, 4);
const VIEW = { labels: true };
const CLOCK = { hour: 19.1, run: 1 / 240 };     // the hour of the day, and how fast it runs (1 = real time; 1/240 = a day in six minutes)
const BG = new THREE.Color(0x0a0c12); scene.background = BG;
function wrapText(g, txt, x, y, w, lh) { let line = ""; for (const word of txt.split(" ")) { if (g.measureText(line + word).width > w && line) { g.fillText(line, x, y); y += lh; line = ""; } line += word + " "; } g.fillText(line, x, y); return y + lh; }
const MSG = document.createElement("div"); MSG.style.cssText = "position:fixed;left:50%;bottom:74px;transform:translateX(-50%);z-index:3;background:rgba(8,12,22,.84);border:1px solid rgba(150,200,255,.4);color:#dce8ff;font:14px/1.5 -apple-system,Helvetica,sans-serif;padding:8px 16px;border-radius:8px;max-width:min(92vw,760px);display:none"; document.body.appendChild(MSG);
let msgT = 0;
function say(s, sec = 6) { MSG.textContent = s; MSG.style.display = renderer.xr.isPresenting ? "none" : "block"; msgT = sec; if (typeof TOAST !== "undefined") toastDraw(s); }
const rnd = Math.random, gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * v); };
// one number from three, always the same for the same three: the city is built from this, so it is the same city every time you come back
const rnd2 = (i, j) => hash(i, j, 11);
const FAIL = { err: "" };
const PANELDIV = document.createElement("div"); PANELDIV.style.cssText = "position:fixed;left:14px;top:12px;z-index:4;background:rgba(10,14,24,.86);border:1px solid rgba(150,200,255,.35);color:#dce8ff;font:13px/1.5 -apple-system,Helvetica,sans-serif;padding:10px 14px;border-radius:10px;max-width:420px"; document.body.appendChild(PANELDIV);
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
// ---------- the city: made as you go, the same every time ----------
// A grid of blocks 80 m across with 20 m streets between them. Each block gets its buildings from its own numbers, so the city is the same
// whenever you come back to it, and goes on in every direction: only the blocks near you are built, and they are thrown away behind you.
// Heights follow a real skyline: most buildings 20-60 m, a few towers, and your own tower at the middle, 180 m to its roof.
const CITY = new THREE.Group(); scene.add(CITY);
const BLOCK = 80, STREET = 22, SPAN = BLOCK + STREET;          // one block and its street: the grid repeats every 102 m
const TOWER = { w: 34, d: 28, floors: 48, fh: 3.6, door: 1.8 }; // your building: 48 floors of 3.6 m = 172.8 m, and the penthouse on top; door: half the front door's width
TOWER.H = TOWER.floors * TOWER.fh;
const GROUND_Y = 0;
// ---- materials: a handful, so a whole city is a few draw calls ----
const MAT = {
  road: new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.96 }),
  walk: new THREE.MeshStandardMaterial({ color: 0x4b4d52, roughness: 0.95 }),
  curb: new THREE.MeshStandardMaterial({ color: 0x5c5e63, roughness: 0.9 }),
  conc: new THREE.MeshStandardMaterial({ color: 0x8d8b86, roughness: 0.85 }),
  brick: new THREE.MeshStandardMaterial({ color: 0x7d5247, roughness: 0.92 }),
  stone: new THREE.MeshStandardMaterial({ color: 0xa39c8e, roughness: 0.86 }),
  glassB: new THREE.MeshStandardMaterial({ color: 0x33434f, roughness: 0.18, metalness: 0.5 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x8e949c, roughness: 0.42, metalness: 0.7 }),
  roof: new THREE.MeshStandardMaterial({ color: 0x3b3d40, roughness: 0.95 }),
  park: new THREE.MeshStandardMaterial({ color: 0x3f5a35, roughness: 1 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 1 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x3e6b34, roughness: 1 }),
};
// One façade texture for the whole city, white where the wall is so each building's own colour tints it, dark or lit where the windows are.
// A second, black-but-for-the-lit-windows copy is the emissive map: turn it up and the windows come on without the walls glowing.
function facadeTex(lit) {
  const c = document.createElement("canvas"); c.width = 128; c.height = 128; const g = c.getContext("2d");
  g.fillStyle = lit ? "#000000" : "#ffffff"; g.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) {
    const x = 6 + k * 30, y = 6 + r * 30, on = hash(r, k, 3) < 0.4;
    if (lit) { if (!on) continue; g.fillStyle = ["#ffe8bc", "#ffd9a0", "#dce8ff"][Math.floor(hash(k, r, 5) * 3)]; g.fillRect(x, y, 20, 20); }
    else { g.fillStyle = on ? "#2a3742" : "#223039"; g.fillRect(x, y, 20, 20);
      g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(x, y, 20, 3); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// the five kinds of wall the city is built of: concrete, brick, stone, dark panel, pale panel
const FACTINT = [0x8d8b86, 0x7d5247, 0xa39c8e, 0x5a6068, 0x9aa0a6];
// a box whose faces each carry the right number of window tiles: 3.2 m between windows across, 3.6 m between floors, so the windows come out
// the size of real windows however big the building is (a plain box stretches one tile over the whole face, which is what makes toy cities)
const TILE_W = 12.8, TILE_H = 14.4;
function facadeBox(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const sc = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) { const [su, sv] = sc[f];
    for (let k = 0; k < 4; k++) { const i2 = f * 4 + k; uv.setXY(i2, uv.getX(i2) * su / TILE_W, uv.getY(i2) * sv / TILE_H); } }
  uv.needsUpdate = true; return g;
}
const SOLID = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
// anything that gives off its own light - street lamps, traffic lights, shop windows - so it shows at night without being a real light
const LAMPM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.9 });
const FACM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, map: facadeTex(false), emissiveMap: facadeTex(true), emissive: 0xffffff, emissiveIntensity: 0 });
function facadeLight(v) { FACM.emissiveIntensity = v; }
// ---- one block: its buildings, pavement and trees, built from its own coordinates ----
const blocks = new Map();     // "i,j" -> THREE.Group
function buildBlock(i, j) {
  const G = new THREE.Group(); G.userData.key = i + "," + j;
  const x0 = i * SPAN - BLOCK / 2, z0 = j * SPAN - BLOCK / 2;
  const solids = [], faces = [], lamps = [], walls = [];     // walls: what you cannot walk through, one box per building
  const col = new THREE.Color();
  const push = (list, g, x, y, z, tint) => { const m = new THREE.Matrix4().makeTranslation(x, y, z); const q = g.clone().applyMatrix4(m);
    col.set(tint); const n = q.attributes.position.count, c = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { c[k * 3] = col.r; c[k * 3 + 1] = col.g; c[k * 3 + 2] = col.b; }
    q.setAttribute("color", new THREE.BufferAttribute(c, 3)); list.push(q); };
  // the pavement round the block, and the kerb
  push(solids, new THREE.BoxGeometry(BLOCK + 10, 0.16, BLOCK + 10), i * SPAN, 0.08, j * SPAN, 0x4b4d52);
  push(solids, new THREE.BoxGeometry(BLOCK + 10.4, 0.2, BLOCK + 10.4), i * SPAN, 0.02, j * SPAN, 0x5c5e63);
  const isPark = rnd2(i * 31 + 7, j * 17 + 3) < 0.09;
  if (isPark) {
    push(solids, new THREE.BoxGeometry(BLOCK, 0.2, BLOCK), i * SPAN, 0.18, j * SPAN, 0x3f5a35);
    for (let k = 0; k < 26; k++) { const x = x0 + 4 + rnd2(k, i * 13 + j) * (BLOCK - 8), z = z0 + 4 + rnd2(k + 50, i + j * 13) * (BLOCK - 8), h = 5 + rnd2(k, 7 + i) * 7;
      push(solids, new THREE.CylinderGeometry(0.22, 0.3, h, 6), x, h / 2, z, 0x4a3a2c); walls.push({ x, z, hw: 0.3, hd: 0.3, y1: h, what: "a tree" });
      push(solids, new THREE.IcosahedronGeometry(1, 0).scale(2.6 + rnd2(k, 3) * 1.6, 2.2 + rnd2(k, 4) * 1.4, 2.6 + rnd2(k, 5) * 1.6), x, h + 1.4, z, 0x3e6b34 + Math.floor(rnd2(k, 9) * 7) * 0x000800); }
  } else {
    // the block is cut into lots along its two axes, and each lot gets a building
    const nx = 2 + Math.floor(rnd2(i, j) * 3), nz = 2 + Math.floor(rnd2(i + 99, j - 7) * 3);
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
      const lw = BLOCK / nx, ld = BLOCK / nz, cx = x0 + (a + 0.5) * lw, cz = z0 + (b + 0.5) * ld;
      if (i === 0 && j === 0) continue;                                    // the middle block is your own tower, built separately
      const r = rnd2(i * 7 + a, j * 13 + b);
      // most buildings 20-60 m; one in twelve a tower of 80-170 m
      const H = r < 0.08 ? 80 + rnd2(a, b + i) * 90 : 14 + Math.pow(rnd2(a + 3, b + j), 1.7) * 52;
      const w = lw - 4 - rnd2(a, b) * 3, d = ld - 4 - rnd2(b, a) * 3;
      const kind = Math.floor(rnd2(a * 5 + i, b * 3 + j) * FACTINT.length);
      push(faces, facadeBox(w, H, d), cx, H / 2, cz, FACTINT[kind]); walls.push({ x: cx, z: cz, hw: w / 2, hd: d / 2 + 0.15, y1: H });
      push(solids, new THREE.BoxGeometry(w + 0.6, 0.5, d + 0.6), cx, H + 0.25, cz, 0x3b3d40);
      // the ground floor is a shop: a glazed front on the two street-facing sides only, with an awning over the pavement. (A lit box round the
      // whole ground floor turned every building into a glowing white plinth at night.)
      { const sh = 3.3, lit = rnd2(a * 11 + i, b * 7 + j) < 0.75;
        for (const sz2 of [-1, 1]) {
          push(lit ? lamps : solids, new THREE.BoxGeometry(w * 0.82, sh - 0.9, 0.12), cx, (sh - 0.9) / 2 + 0.2, cz + sz2 * (d / 2 + 0.07), lit ? 0xffdca8 : 0x2a2e33);
          const aw = 0xb8402e + Math.floor(rnd2(a, b + 5) * 5) * 0x001a22;
          push(solids, new THREE.BoxGeometry(w * 0.86, 0.12, 1.4), cx, sh - 0.25, cz + sz2 * (d / 2 + 0.72), aw); }
        push(solids, new THREE.BoxGeometry(w + 0.25, 0.28, d + 0.25), cx, sh + 0.05, cz, 0x33373c); }
      // roof things: a tank, a stair head, an aerial
      if (H > 30) { push(solids, new THREE.CylinderGeometry(1.6, 1.6, 3.4, 10), cx + w * 0.22, H + 2, cz - d * 0.2, 0x8e949c);
        push(solids, new THREE.BoxGeometry(3.4, 2.6, 3), cx - w * 0.25, H + 1.3, cz + d * 0.22, 0x3b3d40); }
      if (H > 90) push(solids, new THREE.CylinderGeometry(0.2, 0.3, 14, 6), cx, H + 7, cz, 0x8e949c);
    }
  }
  // street lamps along the kerb, and a traffic light at the corner: part of the block's own mesh, so they cost nothing
  for (let k = 0; k < 4; k++) { const a = k / 4 * 6.2832, lx = i * SPAN + Math.cos(a) * (BLOCK / 2 + 3.2), lz = j * SPAN + Math.sin(a) * (BLOCK / 2 + 3.2);
    push(solids, new THREE.CylinderGeometry(0.1, 0.14, 7, 6), lx, 3.5, lz, 0x44484d);
    push(solids, new THREE.BoxGeometry(1.5, 0.16, 0.3), lx + 0.6, 7.0, lz, 0x44484d);
    push(lamps, new THREE.BoxGeometry(0.7, 0.1, 0.26), lx + 1.0, 6.93, lz, 0xfff0d0); }
  { const cx2 = i * SPAN + BLOCK / 2 + 6, cz2 = j * SPAN + BLOCK / 2 + 6;
    push(solids, new THREE.CylinderGeometry(0.09, 0.11, 4.2, 6), cx2, 2.1, cz2, 0x3a3f44);
    push(solids, new THREE.BoxGeometry(0.34, 0.9, 0.3), cx2, 4.3, cz2, 0x24282c);
    const phase = Math.floor(rnd2(i, j) * 3);
    push(lamps, new THREE.CircleGeometry(0.1, 8).rotateY(Math.PI / 2).translate(0.17, 0, 0), cx2, 4.6, cz2, phase === 0 ? 0xff3020 : 0x3a1a16);
    push(lamps, new THREE.CircleGeometry(0.1, 8).rotateY(Math.PI / 2).translate(0.17, 0, 0), cx2, 4.3, cz2, phase === 1 ? 0xffc020 : 0x3a2f16);
    push(lamps, new THREE.CircleGeometry(0.1, 8).rotateY(Math.PI / 2).translate(0.17, 0, 0), cx2, 4.0, cz2, phase === 2 ? 0x30e050 : 0x163a1e); }
  const add = (list, mat, kind) => { if (!list.length) return; const m = new THREE.Mesh(mergeGeos(list), mat); m.userData.kind = kind;
    m.castShadow = kind === "building"; m.receiveShadow = true; G.add(m); };
  add(solids, SOLID, "block"); add(faces, FACM, "building"); add(lamps, LAMPM, "lamp");
  G.userData.solids = walls;
  return G;
}
// the roads: one big plane under everything, with the grid painted on it, so streets cost nothing
{ const g = new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2);
  const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d");
  x.fillStyle = "#3a3d43"; x.fillRect(0, 0, 256, 256);   // asphalt is grey, not black: it was too dark to catch the street lamps
  x.strokeStyle = "#c8b858"; x.lineWidth = 2; x.setLineDash([14, 16]);
  x.beginPath(); x.moveTo(128, 0); x.lineTo(128, 256); x.moveTo(0, 128); x.lineTo(256, 128); x.stroke();
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4000 / SPAN, 4000 / SPAN); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 })); m.position.y = GROUND_Y; m.receiveShadow = true; m.userData.kind = "road"; CITY.add(m); }
// keep the blocks near you, drop the rest. radius in blocks, by where you are standing
function cityStep(p, radius) {
  const ci = Math.round(p.x / SPAN), cj = Math.round(p.z / SPAN), want = new Set();
  for (let i = ci - radius; i <= ci + radius; i++) for (let j = cj - radius; j <= cj + radius; j++) {
    const k = i + "," + j; want.add(k);
    if (!blocks.has(k)) { const G = buildBlock(i, j); blocks.set(k, G); CITY.add(G); } }
  for (const [k, G] of blocks) if (!want.has(k)) { CITY.remove(G); G.traverse(o => o.geometry && o.geometry.dispose()); blocks.delete(k); }
}
// ---------- your building, and the floor you live on ----------
// The tower at the middle of the city: 48 floors, a glass curtain wall, and on top the penthouse floor. Your own room IS the penthouse; the rest
// of the floor beyond its light lock is a hall with the lift lobby, and the lift runs the whole 172.8 m down to the street.
// the building, the floor and the lift car all live in one group, so the whole building can be slid along to meet your room's outer wall
const TOWERG = new THREE.Group(); CITY.add(TOWERG);
const TOW = new THREE.Group(); TOWERG.add(TOW);
const LOB = { y: TOWER.H, w: TOWER.w, d: TOWER.d };     // the penthouse floor's level
const LIFT = { x: 0, z: 0, w: 2.2, d: 2.4, y: TOWER.H, goal: TOWER.H, v: 0, open: 1, phase: "idle", hold: 0 };
// its two stops: the penthouse floor, and the lobby's marble floor, which stands 0.2 m over the street (the car used to stop 0.2 m below it)
LIFT.P = TOWER.H; LIFT.G = GROUND_Y + 0.2;
// where the shaft passes up through the building, in the tower's own coordinates. Every floor it passes through stops at this opening: the
// penthouse floor, the slab under it, the lobby's floor and ceiling and the top of the base all ran solid across the shaft, so when the car
// moved they swept up through it and you saw yourself drop through the floor. The +x edge stops just past the car's sill, so the landing's
// floor runs up to the car and there is no slot down the shaft at your feet.
const SHAFT = { x0: LIFT.x - LIFT.w / 2 - 0.35, x1: LIFT.x + LIFT.w / 2 + 0.05, z0: LIFT.z - LIFT.d / 2 - 0.35, z1: LIFT.z + LIFT.d / 2 + 0.35 };
const box = (g, mat, w, h, d, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
// a slab of floor or ceiling, w by d round (cx, cz), with the shaft's opening left in it: four boxes round the hole
function slabAround(g, mat, w, h, d, cx, y, cz) { const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, S = SHAFT, out = [];
  const add = (a, b, c, e) => { if (b - a > 0.01 && e - c > 0.01) out.push(box(g, mat, b - a, h, e - c, (a + b) / 2, y, (c + e) / 2)); };
  add(x0, S.x0, z0, z1); add(S.x1, x1, z0, z1); add(S.x0, S.x1, z0, S.z0); add(S.x0, S.x1, S.z1, z1); return out; }
// The building is hundreds of boxes, and drawn one by one they were most of what a Quest can draw in a frame. Everything in a group that never
// moves is merged into one mesh per material (and per kind, so clicking on it still names it); doors, buttons and the display stay as they are.
function mergeStatic(G) {
  const sets = new Map();
  for (const m of [...G.children]) { if (!m.isMesh || m.children.length || m.userData.z0 !== undefined || m.userData.c || /liftcall|liftbtn/.test(m.userData.kind || "")) continue;
    const key = m.material.uuid + "|" + (m.userData.kind || ""); if (!sets.has(key)) sets.set(key, []); sets.get(key).push(m); }
  for (const list of sets.values()) { if (list.length < 2) continue;
    const geos = list.map(m => { m.updateMatrix(); const g = m.geometry.clone().applyMatrix4(m.matrix); m.geometry.dispose(); G.remove(m); return g; });
    const M = new THREE.Mesh(mergeGeos(geos), list[0].material); M.userData.kind = list[0].userData.kind; M.userData.pieces = list.length; G.add(M); } }
// a box with no top and no bottom: an upright tube the shaft can run through
function noLids(g) { const I = g.index.array, keep = [];
  for (const gr of g.groups) if (gr.materialIndex !== 2 && gr.materialIndex !== 3) for (let k = gr.start; k < gr.start + gr.count; k++) keep.push(I[k]);
  g.setIndex(keep); g.clearGroups(); return g; }
{ const G = TOW, H = TOWER.H, w = TOWER.w, d = TOWER.d;
  // the tower's body, with its windows: open top and bottom, since the shaft runs up through it
  const bodyG = noLids(facadeBox(w, H - 6, d));
  { const n = bodyG.attributes.position.count, c = new Float32Array(n * 3), t = new THREE.Color(0x5a6068);
    for (let k = 0; k < n; k++) { c[k * 3] = t.r; c[k * 3 + 1] = t.g; c[k * 3 + 2] = t.b; }
    bodyG.setAttribute("color", new THREE.BufferAttribute(c, 3)); }
  const body = new THREE.Mesh(bodyG, FACM); body.position.y = 6 + (H - 6) / 2; body.castShadow = body.receiveShadow = true; body.userData.kind = "tower"; G.add(body);
  // the base: a stone band round the lobby, 6 m high, with the way in cut through it on the +x side. It was one solid block, which from the
  // street stood across the front door: you walked through stone to get in, and the walls you could not pass were a metre inside the ones you saw
  const BX = w / 2 + 0.6, BZ = d / 2 + 0.6, IX = w / 2 - 0.75, IZ = d / 2 - 0.75, EW = TOWER.door, EH = 3.4;
  const st = (sx, sy, sz, x, y, z) => { box(G, MAT.stone, sx, sy, sz, x, y, z).userData.kind = "tower"; };
  st(BX - IX, 6, 2 * BZ, -(BX + IX) / 2, 3, 0);
  for (const s of [-1, 1]) st(2 * BX, 6, BZ - IZ, 0, 3, s * (BZ + IZ) / 2);
  for (const s of [-1, 1]) st(BX - IX, 6, IZ - EW, (BX + IX) / 2, 3, s * (EW + IZ) / 2);
  st(BX - IX, 6 - EH, 2 * EW, (BX + IX) / 2, EH + (6 - EH) / 2, 0);
  slabAround(G, MAT.stone, 2 * BX, 0.45, 2 * BZ, 0, 6 - 0.225, 0).forEach(m => m.userData.kind = "tower");
  const can = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.3, 9), MAT.steel); can.position.set(w / 2 + 1.8, 4.6, 0); can.castShadow = true; G.add(can);
  // the penthouse floor on top: a slab, a parapet, and the glass wall round it
  slabAround(G, MAT.conc, w + 2, 0.5, d + 2, 0, H - 0.25, 0).forEach(m => m.userData.kind = "floor");
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 2, 0.4, d + 2), MAT.conc); roof.position.y = H + 3.2; roof.castShadow = true; G.add(roof);
  for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const len = sx ? d + 2 : w + 2;
    const par = new THREE.Mesh(new THREE.BoxGeometry(sx ? 0.35 : len, 1.1, sz ? 0.35 : len), MAT.conc);
    par.position.set(sx * (w / 2 + 0.9), H + 3.9, sz * (d / 2 + 0.9)); par.castShadow = true; G.add(par); }
  // the shaft's inside between the base and the top floor: concrete walls seen from within, open top and bottom (its lid and floor were
  // two more planes for the car to pass through). The car is closed while it moves, so this is only what stands round it.
  const linY0 = 6.0, linY1 = H - 0.5;
  const lin = new THREE.Mesh(noLids(new THREE.BoxGeometry(LIFT.w + 0.4, linY1 - linY0, LIFT.d + 0.4)), new THREE.MeshStandardMaterial({ color: 0x6e6b66, roughness: 0.92, side: THREE.BackSide }));
  lin.position.set(LIFT.x, (linY0 + linY1) / 2, LIFT.z); lin.userData.kind = "shaft"; G.add(lin);
  mergeStatic(G);
}
// ---------- the rest of the penthouse floor, beyond your door, and the lift ----------
// Local coordinates here are the tower's: the penthouse floor's own floor is at y = TOWER.H. Your room is placed against the hall, so that
// walking out of the light lock puts you in the hall with the lift lobby ahead.
const FLOOR = new THREE.Group(); TOWERG.add(FLOOR);
// The floor plan, in the tower's own coordinates (x -17 to 17, z -14 to 14). Your room is the apartment at the -x end, with the building's
// outer wall as ITS outer wall - that is where its windows belong. Out of its door the hall runs east to the lift lobby in the middle, and
// past that to a residents' lounge at the far end, so the floor is somewhere to be rather than a corridor.
// LOCKX is where the light lock's outer face lands, in the city's coordinates. The hall starts at that face, so in mixed reality, where the
// tower is slid along to meet your room, the hall's start (HALLW.x0, in the tower's coordinates) moves with it and the floor is laid out again.
// (It was fixed at -13 while the lock moved with your room: the wall by your door and the first two flats stood inside your room.)
const LOCKX = -13;
const HALLW = { x0: LOCKX, x1: -3.2, w: 4.4 };
const DOORS = [];   // every door that swings, so walking into one opens it
// One set of numbers for the flats, used by the walls you see and the walls you cannot walk through alike: where their doors are along the
// hall, and how wide each flat is. They were set in two places and disagreed - the flats were wider apart than their doors, so one flat's
// side wall stood across its neighbour's doorway and you could not get in. layFlats() fits them to the hall that is there.
const FLAT = { xs: [], hw: 2.5, gap: 0.75 };
function layFlats() { const L = HALLW.x1 - HALLW.x0, n = L >= 8.6 ? 2 : L >= 3.6 ? 1 : 0; FLAT.xs = [];
  FLAT.hw = n ? Math.min(2.5, L / (2 * n) - 0.1) : 2.5; for (let k = 0; k < n; k++) FLAT.xs.push(HALLW.x0 + (k + 0.5) * L / n); }
const CARPET = new THREE.MeshStandardMaterial({ color: 0x5b4a4a, roughness: 0.98 });
const WALLM = new THREE.MeshStandardMaterial({ color: 0xd8d2c8, roughness: 0.88 });
const TRIM = new THREE.MeshStandardMaterial({ color: 0x2e2a26, roughness: 0.6, metalness: 0.3 });
const GLASS = new THREE.MeshStandardMaterial({ color: 0xaad4e4, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.17, side: THREE.DoubleSide });
const LIFTDOORM = new THREE.MeshStandardMaterial({ color: 0x9aa2aa, roughness: 0.3, metalness: 0.78 });
// a door frame: two jambs and a head round an opening of width ow and height oh, along x (alongX) or along z. A single box here filled the
// doorway with a dark slab - the door could stand open and you still saw a wall.
function frameAt(g, mat, ow, oh, t, x, y0, z, alongX) { const jw = 0.08;
  for (const s2 of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(alongX ? jw : t, oh, alongX ? t : jw), mat);
    m.position.set(alongX ? x + s2 * (ow / 2 + jw / 2) : x, y0 + oh / 2, alongX ? z : z + s2 * (ow / 2 + jw / 2)); g.add(m); }
  const hd = new THREE.Mesh(new THREE.BoxGeometry(alongX ? ow + 2 * jw : t, 0.1, alongX ? t : ow + 2 * jw), mat);
  hd.position.set(x, y0 + oh + 0.05, z); g.add(hd); }
// The shaft where it opens onto a landing. Y is the room's floor, H its height, stopY where the car's floor stops. Walls on three sides, and
// on the hall side the door frame, the wall over it, and a wall either side of the doors wide enough to take them when they slide open
// (there was a 25 cm slot there straight down the shaft, and the open doors stuck out past its corners). A call button beside the doors.
LIFT.SX = LIFT.w / 2 + 0.5; LIFT.POCKET = LIFT.d / 2 + 1.4;   // the landing's front wall, and how far either side of the middle it runs
function shaftAt(G, Y, H, stopY) {
  const sx0 = LIFT.SX, sz0 = LIFT.d / 2 + 0.5, X = LIFT.x + sx0, DH = 2.26, jz = LIFT.d / 2 + 0.08;
  box(G, WALLM, 0.3, H, LIFT.d + 1.0, LIFT.x - sx0, Y + H / 2, LIFT.z).userData.kind = "shaft";
  for (const s of [-1, 1]) box(G, WALLM, LIFT.w + 1.0, H, 0.3, LIFT.x, Y + H / 2, LIFT.z + s * sz0).userData.kind = "shaft";
  frameAt(G, TRIM, LIFT.d, DH, 0.14, X, stopY, LIFT.z, false);
  box(G, WALLM, 0.3, Y + H - (stopY + DH), 2 * LIFT.POCKET, X, (stopY + DH + Y + H) / 2, LIFT.z).userData.kind = "shaft";
  for (const s of [-1, 1]) box(G, WALLM, 0.3, stopY + DH - Y, LIFT.POCKET - jz, X, (Y + stopY + DH) / 2, LIFT.z + s * (jz + LIFT.POCKET) / 2).userData.kind = "shaft";
  // and behind that wall, either side of the shaft, the pockets the car's own doors run into (they stuck out of the shaft's sides)
  for (const s of [-1, 1]) box(G, WALLM, 0.7, H, LIFT.POCKET - sz0 - 0.15, X - 0.5, Y + H / 2, LIFT.z + s * (sz0 + 0.15 + LIFT.POCKET) / 2).userData.kind = "shaft";
  const doors = [];
  for (const s of [-1, 1]) { const dr = box(G, LIFTDOORM, 0.1, DH, LIFT.d / 2 + 0.12, X - 0.02, stopY + DH / 2, LIFT.z + s * (LIFT.d / 4 + 0.05));
    dr.userData.kind = "liftdoor"; dr.userData.s = s; dr.userData.z0 = dr.position.z; doors.push(dr); }
  // the call button: press it (point and pull the trigger, or touch it with a controller) and the car comes to this floor
  box(G, TRIM, 0.06, 0.32, 0.2, X + 0.18, stopY + 1.15, LIFT.z - jz - 0.32);
  const call = new THREE.Mesh(new THREE.CircleGeometry(0.05, 16).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x40e060 }));
  call.position.set(X + 0.22, stopY + 1.15, LIFT.z - jz - 0.32); call.userData.kind = "liftcall"; call.userData.floorY = stopY; G.add(call);
  return { doors, call };
}
// the penthouse floor is laid out by buildPlan(), into PLAN, and laid out again when your room moves the hall's start
const PLAN = new THREE.Group(); FLOOR.add(PLAN);
// in a plain VR session or on a screen there is no room of yours at the -x end, so the penthouse there is furnished; in mixed reality it is hidden
const YOURS = new THREE.Group(); PLAN.add(YOURS);
function buildPlan() {
  for (const c of [...PLAN.children]) if (c !== YOURS) { PLAN.remove(c); c.traverse(o => o.geometry?.dispose()); }
  for (const c of [...YOURS.children]) { YOURS.remove(c); c.traverse(o => o.geometry?.dispose()); }
  layFlats(); DOORS.length = 0;
  const G = PLAN, Y = TOWER.H, H = 3.0, w = TOWER.w, d = TOWER.d;
  slabAround(G, CARPET, w, 0.06, d, 0, Y + 0.03, 0).forEach(m => m.userData.kind = "floor");
  box(G, WALLM, w + 0.2, 0.2, d + 0.2, 0, Y + H + 0.1, 0);                      // the ceiling
  // the glass wall all round the floor, so wherever you stand you are looking out over the city
  for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const len = sx ? d : w;
    const gl = new THREE.Mesh(new THREE.BoxGeometry(sx ? 0.08 : len, H - 0.3, sz ? 0.08 : len), GLASS);
    gl.position.set(sx * (w / 2 - 0.1), Y + 0.15 + (H - 0.3) / 2, sz * (d / 2 - 0.1)); gl.userData.kind = "window"; G.add(gl);
    for (let t = -0.5; t <= 0.51; t += 0.125) box(G, TRIM, 0.14, H, 0.14, sx ? sx * (w / 2 - 0.1) : t * len, Y + H / 2, sz ? sz * (d / 2 - 0.1) : t * len);
    box(G, TRIM, sx ? 0.16 : len, 0.22, sz ? 0.16 : len, sx * (w / 2 - 0.1), Y + 0.2, sz * (d / 2 - 0.1)); }
  // the lift lobby in the middle: the shaft, its doors, the call button, and a light over them
  const top = shaftAt(G, Y, H, LIFT.P); LIFT.landing = top.doors; LIFT.callP = top.call;
  { const l5 = new THREE.Mesh(new THREE.CircleGeometry(0.3, 14).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff0d8 }));
    l5.position.set(LIFT.x + LIFT.w / 2 + 1.6, Y + H - 0.03, LIFT.z); G.add(l5);
    const pl5 = new THREE.PointLight(0xffe8cc, 4.0, 16, 1.25); pl5.position.set(LIFT.x + LIFT.w / 2 + 1.6, Y + H - 0.4, LIFT.z); G.add(pl5); }
  // the wall between your room and the hall, with the light lock's doorway in it
  for (const s2 of [-1, 1]) box(G, WALLM, 0.25, H, (d - 1.6) / 2, HALLW.x0, Y + H / 2, s2 * (d + 1.6) / 4);
  // the hall from your door to the lobby: a runner on the floor and downlights
  box(G, CARPET, HALLW.x1 - HALLW.x0, 0.02, HALLW.w, (HALLW.x0 + HALLW.x1) / 2, Y + 0.07, 0).userData.kind = "floor";
  // the hall's lights: a fitting every couple of metres, bright enough to light the walls and the doors (they were dim pinpricks in a dark tunnel)
  for (let x = HALLW.x0 + 1.2; x < HALLW.x1; x += 2.2) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.34).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff0d8 }));
    l.position.set(x, Y + H - 0.04, 0); G.add(l);
    box(G, TRIM, 1.25, 0.06, 0.48, x, Y + H - 0.02, 0);
    const pl = new THREE.PointLight(0xffe8cc, 4.2, 16, 1.25); pl.position.set(x, Y + H - 0.35, 0); G.add(pl); }
  // the hall's own walls, with the doorways left in them: the doors were standing in open space
  for (const s2 of [-1, 1]) { const zw = s2 * (HALLW.w / 2 + 0.1);
    let x = HALLW.x0; for (const dx of [...FLAT.xs, 99]) { const stop = Math.min(dx - FLAT.gap - 0.15, HALLW.x1);
      if (stop > x + 0.05) box(G, WALLM, stop - x, H, 0.2, (x + stop) / 2, Y + H / 2, zw);
      x = Math.min(dx + FLAT.gap + 0.15, HALLW.x1); if (x >= HALLW.x1) break; }
    box(G, WALLM, HALLW.x1 - HALLW.x0, 0.5, 0.2, (HALLW.x0 + HALLW.x1) / 2, Y + H - 0.25, zw); }
  // ---- the other apartments: doors that open, and rooms behind them ----
  // Each is a real flat off the hall: a sitting room with the building's glass wall at its far end, a kitchen counter, a bed, and a bathroom
  // partition. The door swings on its hinge when you walk into it. (They were four door-shaped boxes with nothing behind them.)
  const APT = []; FLAT.xs.forEach((x, k) => { for (const s of [-1, 1]) APT.push([x, s, `${4 + k}${s < 0 ? "A" : "B"}`]); });
  const WOOD = new THREE.MeshStandardMaterial({ color: 0x4a3a2e, roughness: 0.62 });
  const SOFT = new THREE.MeshStandardMaterial({ color: 0x47525e, roughness: 0.92 });
  const WOODL = new THREE.MeshStandardMaterial({ color: 0x8a6b4a, roughness: 0.7 });
  const WHITE = new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.55 });
  const RUG = new THREE.MeshStandardMaterial({ color: 0x6d5a4a, roughness: 0.96 }), WORK = new THREE.MeshStandardMaterial({ color: 0x3c4249, roughness: 0.4, metalness: 0.5 });
  for (const [dx, dz, name] of APT) {
    const zIn = dz * (HALLW.w / 2 + 0.1), zFar = dz * (d / 2 - 0.25), depth = Math.abs(zFar - zIn);
    // the door itself, hung on a hinge group so it can swing open
    const hinge = new THREE.Group(); hinge.position.set(dx - FLAT.gap, Y, zIn); G.add(hinge);
    box(hinge, WOOD, FLAT.gap * 2, 2.15, 0.06, FLAT.gap, 1.07, 0);
    frameAt(G, TRIM, FLAT.gap * 2, 2.2, 0.12, dx, Y, zIn, true);
    // a handle on both faces, on the leaf, so it swings with the door (it was left hanging in the doorway)
    for (const f of [-1, 1]) { const kn = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), MAT.steel); kn.position.set(FLAT.gap * 1.78, 1.0, f * 0.06); hinge.add(kn); }
    // the number on the door, on its hall side (it was on the side facing into the flat)
    { const c2 = document.createElement("canvas"); c2.width = 128; c2.height = 64; const g2 = c2.getContext("2d");
      g2.fillStyle = "#2a2622"; g2.fillRect(0, 0, 128, 64); g2.fillStyle = "#d8c9a8"; g2.font = "600 42px Georgia, serif"; g2.textAlign = "center";
      g2.fillText(name, 64, 46); const t2 = new THREE.CanvasTexture(c2); t2.colorSpace = THREE.SRGBColorSpace;
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1), new THREE.MeshBasicMaterial({ map: t2 }));
      pl.position.set(dx, Y + 1.75, zIn - dz * 0.05); pl.rotation.y = dz > 0 ? Math.PI : 0; G.add(pl); }
    DOORS.push({ hinge, open: 0, x: dx, z: zIn, dz, name });
    // the flat behind it: its own walls, a glazed far end, and its floor
    const w2 = FLAT.hw, cz2 = (zIn + zFar) / 2;
    box(G, CARPET, w2 * 2, 0.03, depth, dx, Y + 0.08, cz2).userData.kind = "floor";
    box(G, WALLM, 0.22, H, depth, dx - w2, Y + H / 2, cz2); box(G, WALLM, 0.22, H, depth, dx + w2, Y + H / 2, cz2);
    for (const sx2 of [-1, 1]) box(G, WALLM, w2 - FLAT.gap, H, 0.22, dx + sx2 * (w2 + FLAT.gap) / 2, Y + H / 2, zIn);
    // the window wall at the far end, looking out of the building
    { const gl2 = new THREE.Mesh(new THREE.BoxGeometry(w2 * 2 - 0.4, H - 0.5, 0.08), GLASS);
      gl2.position.set(dx, Y + 0.25 + (H - 0.5) / 2, zFar); gl2.userData.kind = "window"; G.add(gl2);
      box(G, TRIM, w2 * 2 - 0.4, 0.2, 0.14, dx, Y + 0.2, zFar); box(G, TRIM, 0.14, H, 0.14, dx, Y + H / 2, zFar); }
    // what is in it: a sofa and a rug facing the window, a low table, a bed in the corner, a kitchen counter, a bathroom partition
    box(G, SOFT, 2.0, 0.4, 0.85, dx, Y + 0.3, cz2 + dz * 0.9); box(G, SOFT, 2.0, 0.5, 0.25, dx, Y + 0.68, cz2 + dz * 1.25);
    box(G, RUG, 2.6, 0.02, 2.0, dx, Y + 0.1, cz2 + dz * 0.1);
    box(G, WOODL, 1.1, 0.06, 0.6, dx, Y + 0.42, cz2 - dz * 0.4);
    for (const sx2 of [-1, 1]) box(G, MAT.steel, 0.05, 0.4, 0.05, dx + sx2 * 0.45, Y + 0.2, cz2 - dz * 0.4);
    // the bed
    box(G, WOODL, 1.4, 0.3, 2.0, dx - w2 + 0.95, Y + 0.2, zFar - dz * 1.4);
    box(G, WHITE, 1.34, 0.22, 1.94, dx - w2 + 0.95, Y + 0.44, zFar - dz * 1.4);
    box(G, WHITE, 1.1, 0.16, 0.45, dx - w2 + 0.95, Y + 0.6, zFar - dz * 0.55);
    // the kitchen: a run of counter with a sink and cupboards
    box(G, WHITE, 1.9, 0.9, 0.6, dx + w2 - 1.1, Y + 0.45, zIn + dz * 1.4);
    box(G, WORK, 2.0, 0.06, 0.66, dx + w2 - 1.1, Y + 0.93, zIn + dz * 1.4);
    box(G, MAT.steel, 0.45, 0.05, 0.4, dx + w2 - 1.6, Y + 0.97, zIn + dz * 1.4);
    box(G, WALLM, 1.9, 0.7, 0.35, dx + w2 - 1.1, Y + 1.85, zIn + dz * 1.4);
    // the bathroom, partitioned off beside the door
    box(G, WALLM, 0.18, H, 1.7, dx - w2 + 1.5, Y + H / 2, zIn + dz * 0.95);
    box(G, WALLM, 1.5, H, 0.18, dx - w2 + 0.75, Y + H / 2, zIn + dz * 1.8);
    box(G, WHITE, 0.45, 0.75, 0.4, dx - w2 + 0.5, Y + 0.38, zIn + dz * 1.5);
    box(G, WHITE, 0.7, 0.5, 0.6, dx - w2 + 1.15, Y + 0.25, zIn + dz * 1.5);
    // a lamp in the ceiling of each flat
    for (const f2 of [0.3, 0.75]) { const zl = zIn + (zFar - zIn) * f2;
      const l2 = new THREE.Mesh(new THREE.CircleGeometry(0.26, 14).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff0d8 }));
      l2.position.set(dx, Y + H - 0.03, zl); G.add(l2);
      const pl2 = new THREE.PointLight(0xffe8cc, 3.6, 15, 1.25); pl2.position.set(dx, Y + H - 0.4, zl); G.add(pl2); }
    // a lamp by the bed, left on
    { const l3 = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffdfae }));
      l3.position.set(dx - w2 + 0.95, Y + 0.72, zFar - dz * 0.45); G.add(l3);
      box(G, MAT.steel, 0.06, 0.5, 0.06, dx - w2 + 0.95, Y + 0.4, zFar - dz * 0.45);
      const pl3 = new THREE.PointLight(0xffd9a0, 1.1, 6, 1.6); pl3.position.set(dx - w2 + 0.95, Y + 0.8, zFar - dz * 0.45); G.add(pl3); } }
  // the residents' lounge at the far end, in front of the glass: chairs, a rug, a table, a planter
  { const LX = 9.5;
    box(G, RUG, 7, 0.02, 6, LX, Y + 0.08, 0).userData.kind = "floor";
    const chM = new THREE.MeshStandardMaterial({ color: 0x3f4a56, roughness: 0.9 });
    for (const [ax, az, ry] of [[LX - 2.2, -1.9, 0.5], [LX - 2.2, 1.9, -0.5], [LX + 2.0, -1.4, 2.5], [LX + 2.0, 1.4, -2.5]]) {
      box(G, chM, 0.9, 0.4, 0.9, ax, Y + 0.32, az, ry); box(G, chM, 0.9, 0.55, 0.22, ax - 0.34 * Math.cos(ry), Y + 0.72, az + 0.34 * Math.sin(ry), ry); }
    box(G, WOODL, 1.5, 0.07, 0.9, LX, Y + 0.45, 0);
    for (const s2 of [-1, 1]) { const l4 = new THREE.Mesh(new THREE.CircleGeometry(0.3, 14).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff0d8 }));
      l4.position.set(LX, Y + H - 0.03, s2 * 2.4); G.add(l4);
      const pl4 = new THREE.PointLight(0xffe8cc, 4.4, 20, 1.25); pl4.position.set(LX, Y + H - 0.4, s2 * 2.4); G.add(pl4); }
    for (const s2 of [-1, 1]) { box(G, new THREE.MeshStandardMaterial({ color: 0x5a5e62, roughness: 0.9 }), 1.2, 0.5, 1.2, LX, Y + 0.25, s2 * 4.6);
      const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 0), new THREE.MeshStandardMaterial({ color: 0x3e6b34, roughness: 1 }));
      bush.position.set(LX, Y + 0.85, s2 * 4.6); bush.castShadow = true; G.add(bush); } }
  // a console table and two pictures on the hall wall, between the doorways (the pictures were hung across two of them)
  { const zw = -HALLW.w / 2, cx2 = (HALLW.x0 + HALLW.x1) / 2, free = x => x > HALLW.x0 + 0.8 && x < HALLW.x1 - 0.6 && FLAT.xs.every(f => Math.abs(x - f) > FLAT.gap + 0.85);
    const spots = [cx2, cx2 - 1.3, cx2 + 1.3, cx2 - 2.4, cx2 + 2.4, HALLW.x0 + 1.4, HALLW.x1 - 1.2].filter(free);
    if (spots[0] !== undefined) { const cx = spots[0];
      box(G, new THREE.MeshStandardMaterial({ color: 0x4a3f33, roughness: 0.6 }), 1.2, 0.06, 0.4, cx, Y + 0.78, zw + 0.25);
      for (const dx of [-0.5, 0.5]) box(G, MAT.steel, 0.05, 0.75, 0.05, cx + dx, Y + 0.4, zw + 0.25); }
    spots.slice(1, 3).forEach((px, k) => { box(G, TRIM, 0.75, 1.0, 0.05, px, Y + 1.6, zw + 0.06);
      box(G, new THREE.MeshStandardMaterial({ color: [0x6b4a3a, 0x3a4a5a][k], roughness: 0.8 }), 0.61, 0.86, 0.02, px, Y + 1.6, zw + 0.09); }); }
  // your own penthouse at the -x end, for when it is not your real room: a sitting area, a dining table, a bed, and lights
  { const Ys = YOURS, x0 = -w / 2 + 0.2, cx = (x0 + HALLW.x0) / 2, room = HALLW.x0 - x0;
    if (room > 2.5) {
      box(Ys, RUG, Math.min(3.2, room - 0.6), 0.02, 4.2, cx, Y + 0.08, 4.6);
      box(Ys, SOFT, 0.9, 0.42, 2.6, x0 + 0.55, Y + 0.3, 4.6); box(Ys, SOFT, 0.25, 0.5, 2.6, x0 + 0.2, Y + 0.7, 4.6);
      box(Ys, WOODL, 0.7, 0.06, 1.3, x0 + 1.9, Y + 0.42, 4.6);
      box(Ys, WOOD, Math.min(1.0, room - 1.4), 0.06, 2.0, cx, Y + 0.76, -4.2);
      for (const s of [-1, 1]) for (const t of [-0.6, 0, 0.6]) box(Ys, SOFT, 0.45, 0.45, 0.45, cx + s * 0.85, Y + 0.25, -4.2 + t);
      box(Ys, WOODL, 2.0, 0.3, 1.6, x0 + 1.1, Y + 0.2, -10.5); box(Ys, WHITE, 1.94, 0.22, 1.54, x0 + 1.1, Y + 0.44, -10.5);
      box(Ys, WHITE, 0.45, 0.16, 1.2, x0 + 0.35, Y + 0.6, -10.5);
      box(Ys, WHITE, 2.2, 0.9, 0.6, cx, Y + 0.45, 12.9); box(Ys, WORK, 2.3, 0.06, 0.66, cx, Y + 0.93, 12.9); }
    for (const z of [-7, 5]) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.3, 14).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff0d8 }));
      l.position.set(cx, Y + H - 0.03, z); Ys.add(l); const pl = new THREE.PointLight(0xffe8cc, 4.0, 18, 1.25); pl.position.set(cx, Y + H - 0.4, z); Ys.add(pl); } }
  mergeStatic(PLAN); mergeStatic(YOURS);
  SOLIDS.length = 0;   // the walls you cannot pass are gathered again
}
const SOLIDS = [];
buildPlan();
// ---- the lift car ----
// A closed box while it moves: floor, ceiling, three walls, the doors and a panel over them. Nothing of the building passes through it.
const CAR = new THREE.Group(); TOWERG.add(CAR);
{ const w = LIFT.w, d = LIFT.d, H = 2.5;
  box(CAR, new THREE.MeshStandardMaterial({ color: 0x6a6f76, roughness: 0.5, metalness: 0.6 }), w, 0.1, d, 0, -0.05, 0).userData.kind = "liftfloor";
  box(CAR, new THREE.MeshStandardMaterial({ color: 0xc8ccd2, roughness: 0.35, metalness: 0.5 }), w, 0.08, d, 0, H, 0);
  const panelM = new THREE.MeshStandardMaterial({ color: 0x8a7f72, roughness: 0.55 });
  box(CAR, panelM, 0.08, H, d, -w / 2, H / 2, 0); box(CAR, panelM, w, H, 0.08, 0, H / 2, -d / 2); box(CAR, panelM, w, H, 0.08, 0, H / 2, d / 2);
  box(CAR, panelM, 0.08, H - 2.26, d, w / 2 - 0.02, 2.26 + (H - 2.26) / 2, 0);     // over the doors: there was a gap there onto the shaft
  box(CAR, MAT.steel, 0.04, 0.05, d - 0.16, -w / 2 + 0.1, 0.95, 0);                  // a handrail
  const lamp = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.4, d - 0.4).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff4e4 })); lamp.position.y = H - 0.05; CAR.add(lamp);
  { const pl = new THREE.PointLight(0xffeedd, 3.2, 9, 1.2); pl.position.set(0, H - 0.4, 0); CAR.add(pl); }
  // the car's own doors
  CAR.doors = [];
  for (const s of [-1, 1]) { const dr = box(CAR, new THREE.MeshStandardMaterial({ color: 0xb6bcc4, roughness: 0.28, metalness: 0.8 }), 0.08, 2.26, d / 2 + 0.08, w / 2 - 0.02, 1.13, s * (d / 4 + 0.03));   // they overlap where they meet: no seam
    dr.userData.z0 = dr.position.z; dr.userData.s = s; CAR.doors.push(dr); }
  // the panel beside the doors, facing into the car: a display of the floor you are passing, and a button for each stop. Point at a button
  // and pull the trigger, or touch it with a controller. (The two buttons there were 3.5 cm discs facing INTO the back wall: from inside the
  // car they could be neither seen nor pressed.)
  const PX = w / 2 - 0.42, PZ = d / 2 - 0.045;
  box(CAR, TRIM, 0.34, 0.66, 0.02, PX, 1.3, PZ);
  const dc = document.createElement("canvas"); dc.width = 256; dc.height = 96; const dt2 = new THREE.CanvasTexture(dc); dt2.colorSpace = THREE.SRGBColorSpace;
  CAR.display = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.0975).rotateY(Math.PI), new THREE.MeshBasicMaterial({ map: dt2, toneMapped: false }));
  CAR.display.position.set(PX, 1.5, PZ - 0.012); CAR.display.userData = { c: dc, t: dt2, txt: "" }; CAR.add(CAR.display);
  CAR.btn = [];
  for (const [k, label, floorY] of [[0, "P", LIFT.P], [1, "G", LIFT.G]]) {
    const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
    g.fillStyle = "#ffffff"; g.beginPath(); g.arc(64, 64, 62, 0, 6.2832); g.fill(); g.fillStyle = "#20252b"; g.beginPath(); g.arc(64, 64, 50, 0, 6.2832); g.fill();
    g.fillStyle = "#ffffff"; g.font = "700 66px -apple-system, Helvetica, sans-serif"; g.textAlign = "center"; g.fillText(label, 64, 88);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const b = new THREE.Mesh(new THREE.CircleGeometry(0.05, 24).rotateY(Math.PI), new THREE.MeshBasicMaterial({ map: t, color: 0x9aa4ae, toneMapped: false }));
    b.position.set(PX, 1.3 - k * 0.14, PZ - 0.014); b.userData.kind = "liftbtn"; b.userData.floorY = floorY; CAR.add(b); CAR.btn.push(b); }
  mergeStatic(CAR);
}
// a door swings open when you are close to it and in front of it, and falls shut behind you; the glass doors at the front of the building slide
const LOBBYDOOR = { leaves: [], open: 0 };
function doorStep(dt) {
  // taken from where your head actually is, not from the walking bookkeeping, which lags a frame or two in the headset and left doors shut
  const h = CITY.worldToLocal(camera.getWorldPosition(V3())), x = h.x - TOWERG.position.x, z = h.z;
  for (const D of DOORS) { const near = Math.hypot(x - D.x, z - D.z) < 2.6 && Math.abs(h.y - TOWER.H - 1.5) < 2;
    D.open = clampN(D.open + (near ? 1 : -1) * dt * 2.2, 0, 1);
    D.hinge.rotation.y = D.dz > 0 ? -D.open * 1.5 : D.open * 1.5; }
  const nearL = Math.abs(x - LOBBYDOOR.x) < 4 && Math.abs(z) < 3.5 && h.y < 6;
  LOBBYDOOR.open = clampN(LOBBYDOOR.open + (nearL ? 1 : -1) * dt * 1.6, 0, 1);
  for (const lf of LOBBYDOOR.leaves) lf.position.z = lf.userData.z0 + lf.userData.s * LOBBYDOOR.open * (TOWER.door - 0.05);
}
// ---- the lift: it works as a lift does. Press a button and the doors close; only once they are shut does the car move, easing away, running
// at 6 m/s and easing in; it stops level with the floor, waits a moment and opens. (It used to slam its doors shut in one frame and leave at
// once with you still walking in, and pressing for the floor you were on sent nothing.) ----
const LIFTA = 1.2, LIFTV = 6.0, DOORT = 1.5;       // its acceleration (m/s²), top speed (m/s), and how long its doors take
function liftTo(y) {
  if (Math.abs(y - LIFT.goal) < 0.01 && LIFT.phase !== "idle") return;                    // already on its way there
  LIFT.goal = y;
  if (Math.abs(LIFT.y - y) < 0.02 && LIFT.phase !== "moving") { if (LIFT.phase === "closing") LIFT.phase = "opening"; return; }   // it is here
  if (LIFT.phase !== "moving") LIFT.phase = "closing";
  say(y > LIFT.y ? "The lift: doors closing, going up." : "The lift: doors closing, going down.", 4);
}
const liftFloorWords = () => Math.abs(LIFT.y - LIFT.P) < 0.3 ? "P" : Math.abs(LIFT.y - LIFT.G) < 0.3 ? "G" : String(Math.max(1, Math.round(LIFT.y / TOWER.fh)));
function liftStep(dt) {
  const L = LIFT, d = L.goal - L.y;
  if (L.phase === "closing") { L.open = Math.max(0, L.open - dt / DOORT); if (L.open === 0) L.phase = Math.abs(d) < 0.005 ? "opening" : "moving"; }
  else if (L.phase === "moving") {
    // the speed it should be doing here: no more than it can brake from in the distance left, so it stops on the floor rather than past it
    const vt = Math.sign(d) * Math.max(0.05, Math.min(LIFTV, Math.sqrt(2 * LIFTA * Math.abs(d))));
    const rate = (Math.abs(vt) < Math.abs(L.v) || Math.sign(vt) !== Math.sign(L.v) ? 2 : 1) * LIFTA * dt;
    L.v += clampN(vt - L.v, -rate, rate);
    if (Math.sign(L.v) === Math.sign(d) && Math.abs(L.v * dt) >= Math.abs(d)) { L.y = L.goal; L.v = 0; L.phase = "arrived"; L.hold = 0.5; }
    else L.y += L.v * dt; }
  else if (L.phase === "arrived") { if ((L.hold -= dt) <= 0) { L.phase = "opening"; say(L.y > TOWER.H / 2 ? "The penthouse floor." : "The ground floor: out of the lobby to the street.", 4); } }
  else if (L.phase === "opening") { L.open = Math.min(1, L.open + dt / DOORT); if (L.open === 1) L.phase = "idle"; }
  CAR.position.set(L.x, L.y, L.z);
  const slide = L.open * (L.d / 2 + 0.05);
  for (const dr of CAR.doors) dr.position.z = dr.userData.z0 + dr.userData.s * slide;
  // the landing doors open with the car's only at the floor where it stands
  const atTop = Math.abs(L.y - L.P) < 0.02, atBottom = Math.abs(L.y - L.G) < 0.02;
  for (const dr of L.landing) dr.position.z = dr.userData.z0 + dr.userData.s * (atTop ? slide : 0);
  for (const dr of L.ground) dr.position.z = dr.userData.z0 + dr.userData.s * (atBottom ? slide : 0);
  // the button for where it is going is lit; the call buttons light while it is coming to them
  const going = L.phase !== "idle" && L.phase !== "opening";
  for (const b of CAR.btn) b.material.color.setHex(going && Math.abs(L.goal - b.userData.floorY) < 0.01 ? 0xffd27a : 0x9aa4ae);
  for (const b of [L.callP, L.callG]) b.material.color.setHex(going && Math.abs(L.goal - b.userData.floorY) < 0.01 ? 0xffd27a : 0x2f8a46);
  const txt = (L.v > 0.05 ? "▲ " : L.v < -0.05 ? "▼ " : "") + liftFloorWords(), D = CAR.display.userData;
  if (txt !== D.txt) { D.txt = txt; const g = D.c.getContext("2d"); g.fillStyle = "#0b0d0f"; g.fillRect(0, 0, 256, 96);
    g.fillStyle = "#ff9a3c"; g.font = "700 64px Menlo, monospace"; g.textAlign = "center"; g.fillText(txt, 128, 72); D.t.needsUpdate = true; }
}
// press a lift button by touching it: any controller within 6 cm of one presses it
function pokeStep(dt, points) {
  for (const b of [...CAR.btn, LIFT.callP, LIFT.callG]) { b.userData.cool = Math.max(0, (b.userData.cool || 0) - dt);
    if (b.userData.cool > 0 || !b.parent) continue; const p = b.getWorldPosition(V3());
    if (points.some(q => q.distanceTo(p) < 0.06)) { b.userData.cool = 1; liftTo(b.userData.floorY); } }
}
// ---- the lobby at the foot of the tower, so the lift lands somewhere you can walk out of ----
{ const G = FLOOR, Y = GROUND_Y, H = 5.4, w = TOWER.w - 1.2, d = TOWER.d - 1.2;
  const marble = new THREE.MeshStandardMaterial({ color: 0xcfc8bb, roughness: 0.35, metalness: 0.05 });
  slabAround(G, marble, w, 0.2, d, 0, Y + 0.1, 0).forEach(m => m.userData.kind = "floor");
  slabAround(G, WALLM, w, 0.3, d, 0, Y + H, 0);
  // walls, with the way out on the +x side
  box(G, WALLM, 0.3, H, d, -w / 2, Y + H / 2, 0);
  box(G, WALLM, w, H, 0.3, 0, Y + H / 2, -d / 2); box(G, WALLM, w, H, 0.3, 0, Y + H / 2, d / 2);
  for (const s of [-1, 1]) box(G, WALLM, 0.3, H, d / 2 - TOWER.door, w / 2, Y + H / 2, s * (d / 2 + TOWER.door) / 2);
  box(G, TRIM, 0.34, H - 3.2, 2 * TOWER.door, w / 2, Y + 3.2 + (H - 3.2) / 2, 0);
  // the front doors: two glass leaves that slide apart as you come to them
  const doorM = new THREE.MeshStandardMaterial({ color: 0xaad4e4, roughness: 0.07, metalness: 0.15, transparent: true, opacity: 0.3 });
  LOBBYDOOR.x = w / 2;
  for (const s of [-1, 1]) { const lf = box(G, doorM, 0.08, 3.0, TOWER.door + 0.04, w / 2, Y + 1.7, s * TOWER.door / 2); lf.userData.kind = "entrance";
    lf.userData.z0 = lf.position.z; lf.userData.s = s; LOBBYDOOR.leaves.push(lf);
    box(lf, TRIM, 0.1, 3.0, 0.05, 0, 0, -s * (TOWER.door / 2 - 0.02)).userData.kind = "entrance"; }   // a metal edge on each leaf, sliding with it
  // the lift down here: the shaft, its landing doors and its call button
  const gr = shaftAt(G, Y, H - 0.15, LIFT.G); LIFT.ground = gr.doors; LIFT.callG = gr.call;
  box(G, new THREE.MeshStandardMaterial({ color: 0x4a3f33, roughness: 0.6 }), 3.2, 1.1, 0.8, w / 4, Y + 0.75, -d / 4);
  // somewhere to wait: two sofas facing each other over a rug and a low table, and planters along the walls (it was a bare marble hall)
  { const sofaM = new THREE.MeshStandardMaterial({ color: 0x3c4652, roughness: 0.9 }), potM = new THREE.MeshStandardMaterial({ color: 0x5a5e62, roughness: 0.9 });
    const leafM = new THREE.MeshStandardMaterial({ color: 0x3e6b34, roughness: 1 }), SX = -8, SZ = 6.5;
    box(G, new THREE.MeshStandardMaterial({ color: 0x6d5a4a, roughness: 0.96 }), 5, 0.02, 4, SX, Y + 0.21, SZ);
    for (const s of [-1, 1]) { box(G, sofaM, 3.0, 0.45, 0.9, SX, Y + 0.42, SZ + s * 1.5); box(G, sofaM, 3.0, 0.5, 0.25, SX, Y + 0.85, SZ + s * 1.85); }
    box(G, new THREE.MeshStandardMaterial({ color: 0x6b5641, roughness: 0.7 }), 1.6, 0.08, 0.9, SX, Y + 0.6, SZ);
    for (const [px, pz] of [[-14.5, -11.5], [-14.5, 11.5], [12, 11.5], [12, -11.5], [14, 3.2], [14, -3.2]]) {
      box(G, potM, 1.0, 0.8, 1.0, px, Y + 0.6, pz); const b2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 0), leafM); b2.position.set(px, Y + 1.5, pz); G.add(b2); } }
  // the lights, clear of the shaft (the middle one hung inside it, and the car rode up through it)
  for (const lx of [-9, -4, 6]) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.3, 16).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff0dc }));
    l.position.set(lx, Y + H - 0.2, 0); G.add(l); const pl = new THREE.PointLight(0xffe8cc, 7.0, 40, 1.15); pl.position.set(lx, Y + H - 0.6, 0); G.add(pl); }
  mergeStatic(G); }
// ---------- the light lock between your room and the rest of the floor ----------
// Ported from melanoma.html, which took it from burgess.js: a fixed outer shell with two openings, one to your room and one to the floor
// outside, and inside it a drum with a single opening that makes a half turn. The two are never open to each other at once.
const LKM = { paint: WALLM.clone(), steel: MAT.steel.clone(), yell: TRIM.clone() };
// ---- mixed reality: your room stays your room. The skin outside is drawn only through the hatch, so your real floor and walls are still there;
// step out through the hatch and the world takes over (as the Burgess base does). The hatch's opening is what writes the mask.
const PORTAL = { mesh: null, on: false, mats: new Set() };
{ const g = new THREE.PlaneGeometry(1.0, 2.1).translate(0, 1.05, 0).rotateY(Math.PI / 2);
  PORTAL.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }));
  // the penthouse floor's own level (the melanoma port had this at the city's ground, 172.8 m below where it belongs)
  PORTAL.mesh.position.set(LOCKX, TOWER.H - 0.3, 0); PORTAL.mesh.renderOrder = -100; PORTAL.mesh.visible = false; CITY.add(PORTAL.mesh); }
// gather every material the outside is made of, once it has all been built
function portalMats() { PORTAL.mats.clear(); CITY.traverse(o => { if (!o.isMesh || o === PORTAL.mesh) return; const m = o.material; (Array.isArray(m) ? m : [m]).forEach(x => x && PORTAL.mats.add(x)); }); }
// on: the outside shows only through the hatch. off: it shows everywhere (you are outside, or this is VR / a screen)
function setPortal(on) {
  // the world is built in stages (the tissue only once you are in the headset), so the list of what to mask is gathered again whenever the
  // world has grown: anything added after the first gathering was being drawn straight into your room, unmasked
  let n = 0; CITY.traverse(o => { if (o.isMesh) n++; });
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
    const fl = new THREE.Mesh(new THREE.CylinderGeometry(RO, RO, 0.03, 30), MAT.steel); fl.position.y = 0.015; SH.add(fl);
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
    box(SH, MAT.steel, DW + 0.08, 0.02, gap + 0.08, 0, 0.01, RO + gap / 2 - 0.02); }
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
    if (LOCK.inT > 0.9) { LOCK.bst = "closing"; say("The light lock turns: its drum carries the opening round you, from your room to the floor outside. The two are never open to each other at once.", 6); } }
  else if (LOCK.bst === "closing" && LOCK.outOpen > 0.98) { LOCK.bst = "sealed"; MRS.mode = "outside";
    say("The opening faces the rest of the floor. Walk out: the hall, and the lift down to the street.", 8); }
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
// ---------- fitting your room out as the penthouse (ported from melanoma.html, which took it from burgess.js's mrBuild) ----------
// The headset's Space Setup gives the room's planes. Your real windows become openings onto the skin, framed in steel like portholes; the light
// lock is stood against a wall, chosen to face your largest window, clear of your furniture, your windows and your real door; if no wall is free it
// stands on open floor as near a wall as fits. Everything beyond is the base, placed so the lock's outer door opens into its hall.
const MRFIT = new THREE.Group(); scene.add(MRFIT);
const WINPORTAL = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
const FRAMEM2 = new THREE.MeshStandardMaterial({ color: 0x3a3f45, metalness: 0.6, roughness: 0.45 });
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
  // your real windows become the penthouse's windows onto the city, framed in steel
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
  buildLock(B.C, B.n.clone().negate(), B.t);
  // how deep your room is, measured from the lock straight back across it: your far wall is the one with your windows in it, and that wall
  // has to BE the building's outer wall, or your windows look out onto the inside of the floor
  let depth = 4.0; { let best = 0; for (const w of walls) { const d2 = B.C.clone().sub(w.pos).dot(B.n.clone().negate()); if (d2 > best && Math.abs(w.n.dot(B.n)) > 0.6) best = d2; } if (best > 1.2) depth = best; }
  LOCK.roomDepth = depth;
  placeWorldFromLock(B.C, B.n);
  return true;
}
// put the floor and the city beyond the lock: the hall begins at the lock's base-side opening, and the penthouse floor sits on your own floor
function placeWorldFromLock(C, inward) {
  const baseSide = inward.clone().negate(), ang = Math.atan2(baseSide.x, baseSide.z);
  CITY.rotation.set(0, ang - Math.PI / 2, 0); CITY.updateMatrixWorld(true);
  // the lock's base-side face lands at the hall's start; the tower is then slid along so its outer wall meets your room's far wall
  const local = V3(LOCKX, 0, 0).applyEuler(CITY.rotation);
  // the room's depth is measured from the lock's middle, and the hall starts at the lock's far FACE, so the shell's own width counts too
  TOWERG.position.x = (LOCKX - (LOCK.RO + (LOCK.back || 0.03)) - (LOCK.roomDepth || 4.0)) + TOWER.w / 2;
  // the hall begins at the lock's face: lay the floor out again from there, and gather the walls and the mask again
  const x0 = LOCKX - TOWERG.position.x;
  if (Math.abs(x0 - HALLW.x0) > 0.01) { HALLW.x0 = x0; buildPlan(); PORTAL.n = -1; }
  const face = C.clone().addScaledVector(baseSide, LOCK.RO + (LOCK.back || 0.03));
  // the penthouse floor is at y = TOWER.H in the city's own coordinates: drop the whole city so that floor is your own floor, 172.8 m up
  CITY.position.set(face.x - local.x, -TOWER.H, face.z - local.z); CITY.updateMatrixWorld(true);
  MRS.placed = true;
}
// ---------- the street: traffic, people, lights and shopfronts ----------
// Cars run in lanes down the middle of each street, people walk the pavements round each block, and the lights at the crossings change. All of
// it is drawn as a handful of instanced meshes, so a city full of traffic costs a few draw calls.
const LIFE = new THREE.Group(); CITY.add(LIFE);
const LANE = STREET / 4;                       // how far a lane sits from the middle of the street
const CARS = { n: 180, list: [] };
const PEOPLE = { n: 150, list: [] };
// ---- the cars: a body, a cabin, and two pairs of lights ----
{ const body = new THREE.BoxGeometry(1.8, 0.75, 4.3), cab = new THREE.BoxGeometry(1.64, 0.62, 2.1).translate(0, 0.66, -0.2);
  const car = mergeGeos([body, cab]);
  CARS.mesh = new THREE.InstancedMesh(car, new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.35 }), CARS.n);
  CARS.mesh.castShadow = true; CARS.mesh.frustumCulled = false; CARS.mesh.userData.kind = "car"; LIFE.add(CARS.mesh);
  // headlights and tail lights, as flat discs that do not light the world (a hundred real lights would not run)
  const lampG = mergeGeos([new THREE.CircleGeometry(0.16, 8).translate(-0.62, 0.18, -2.17), new THREE.CircleGeometry(0.16, 8).translate(0.62, 0.18, -2.17)]);
  CARS.head = new THREE.InstancedMesh(lampG, new THREE.MeshBasicMaterial({ color: 0xfff4d8 }), CARS.n); CARS.head.frustumCulled = false; LIFE.add(CARS.head);
  const tailG = mergeGeos([new THREE.CircleGeometry(0.14, 8).rotateY(Math.PI).translate(-0.62, 0.22, 2.17), new THREE.CircleGeometry(0.14, 8).rotateY(Math.PI).translate(0.62, 0.22, 2.17)]);
  CARS.tail = new THREE.InstancedMesh(tailG, new THREE.MeshBasicMaterial({ color: 0xd02a18 }), CARS.n); CARS.tail.frustumCulled = false; LIFE.add(CARS.tail);
  const col = new THREE.Color();
  for (let i = 0; i < CARS.n; i++) { CARS.list.push({ axis: 0, line: 0, dir: 1, s: 0, v: 0, seed: i });
    col.setHSL(hash(i, 3, 7), 0.1 + hash(i, 5, 7) * 0.5, 0.22 + hash(i, 9, 7) * 0.5); CARS.mesh.setColorAt(i, col); } }
// ---- the people: a body and a head, walking the pavements ----
{ const p = mergeGeos([new THREE.CylinderGeometry(0.17, 0.2, 1.1, 6).translate(0, 0.55, 0), new THREE.SphereGeometry(0.13, 7, 5).translate(0, 1.26, 0)]);
  PEOPLE.mesh = new THREE.InstancedMesh(p, new THREE.MeshStandardMaterial({ roughness: 0.9, vertexColors: false }), PEOPLE.n);
  PEOPLE.mesh.castShadow = true; PEOPLE.mesh.frustumCulled = false; PEOPLE.mesh.userData.kind = "person"; LIFE.add(PEOPLE.mesh);
  const col = new THREE.Color();
  for (let i = 0; i < PEOPLE.n; i++) { PEOPLE.list.push({ bi: 0, bj: 0, u: hash(i, 2, 4), dir: hash(i, 7, 4) < 0.5 ? 1 : -1, v: 0.9 + hash(i, 11, 4) * 0.6 });
    col.setHSL(hash(i, 13, 4), 0.25 + hash(i, 17, 4) * 0.4, 0.2 + hash(i, 19, 4) * 0.4); PEOPLE.mesh.setColorAt(i, col); } }
// ---- put a car in a lane near you, going somewhere ----
function placeCar(c, cx, cz, far) {
  const R = 170, i = Math.round(cx / SPAN), j = Math.round(cz / SPAN);
  c.axis = hash(c.seed, far | 0, 21) < 0.5 ? 0 : 1;
  c.line = (c.axis ? j : i) + Math.floor((hash(c.seed, far | 0, 23) - 0.5) * 7);
  c.dir = hash(c.seed, far | 0, 27) < 0.5 ? 1 : -1;
  c.v = 7 + hash(c.seed, far | 0, 29) * 7;                      // 25-50 km/h
  const along = (c.axis ? cx : cz) + (hash(c.seed, far | 0, 31) - 0.5) * 2 * R;
  c.s = along;
}
function carMatrix(c, m4, q, v3) {
  const across = c.line * SPAN + (BLOCK / 2 + LANE) * (c.dir > 0 ? 1 : -1) * (c.axis ? -1 : 1);
  const x = c.axis ? c.s : across, z = c.axis ? across : c.s;
  const ang = c.axis ? (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (c.dir > 0 ? 0 : Math.PI);
  q.setFromAxisAngle(V3(0, 1, 0), ang); m4.compose(v3.set(x, GROUND_Y + 0.45, z), q, V3(1, 1, 1)); return m4;
}
const _m4C = new THREE.Matrix4(), _qC = new THREE.Quaternion(), _v3C = V3();
function lifeStep(dt, px, pz) {
  // cars
  for (let i = 0; i < CARS.n; i++) { const c = CARS.list[i];
    if (!c.v) placeCar(c, px, pz, i);
    c.s += c.dir * c.v * dt * (c.axis ? 1 : 1);
    const dx = (c.axis ? c.s : c.line * SPAN) - px, dz = (c.axis ? c.line * SPAN : c.s) - pz;
    if (Math.abs(dx) > 190 || Math.abs(dz) > 190) placeCar(c, px, pz, i + 1000 * Math.floor(performance.now() / 1000));
    CARS.mesh.setMatrixAt(i, carMatrix(c, _m4C, _qC, _v3C)); CARS.head.setMatrixAt(i, _m4C); CARS.tail.setMatrixAt(i, _m4C); }
  CARS.mesh.instanceMatrix.needsUpdate = CARS.head.instanceMatrix.needsUpdate = CARS.tail.instanceMatrix.needsUpdate = true;
  const night = clampN(1.3 - (SUN.intensity / 2.3) * 1.6, 0, 1);
  CARS.head.material.opacity = CARS.tail.material.opacity = night; CARS.head.material.transparent = CARS.tail.material.transparent = true;
  // people, walking round the edge of whichever block they belong to
  const bi = Math.round(px / SPAN), bj = Math.round(pz / SPAN), per = 4 * (BLOCK + 8);
  for (let i = 0; i < PEOPLE.n; i++) { const p = PEOPLE.list[i];
    if (!p.set || Math.abs(p.bi - bi) > 2 || Math.abs(p.bj - bj) > 2) { p.set = true; p.bi = bi + Math.floor((hash(i, 31, 6) - 0.5) * 5); p.bj = bj + Math.floor((hash(i, 37, 6) - 0.5) * 5); }
    p.u = (p.u + p.dir * p.v * dt / per + 1) % 1;
    const t = p.u * 4, side = Math.floor(t), f = t - side, L = BLOCK + 8, h = L / 2;
    let x, z; if (side === 0) { x = -h + f * L; z = -h; } else if (side === 1) { x = h; z = -h + f * L; } else if (side === 2) { x = h - f * L; z = h; } else { x = -h; z = h - f * L; }
    _qC.setFromAxisAngle(V3(0, 1, 0), [0, -Math.PI / 2, Math.PI, Math.PI / 2][side] * (p.dir > 0 ? 1 : 1));
    const bob = Math.sin(performance.now() / 260 + i) * 0.03;
    _m4C.compose(_v3C.set(p.bi * SPAN + x, GROUND_Y + 0.17 + bob, p.bj * SPAN + z), _qC, V3(1, 1, 1));
    PEOPLE.mesh.setMatrixAt(i, _m4C); }
  PEOPLE.mesh.instanceMatrix.needsUpdate = true;
}
// ---------- the readout, and the wrist menu ----------
const hourWords = () => { const h = Math.floor(CLOCK.hour), m = Math.floor((CLOCK.hour - h) * 60); return `${((h + 11) % 12 + 1)}:${m < 10 ? "0" : ""}${m} ${h < 12 ? "am" : "pm"}`; };
const whereWords = () => {
  if (MRS.on && MRS.mode === "inside") return "your room: the penthouse";
  if (inCar(ME.x, ME.z) && Math.abs(ME.y - LIFT.y) < 1.5) return `in the lift, ${Math.round(LIFT.y)} m up`;
  if (ME.y > TOWER.H - 2) return "the penthouse floor, 172.8 m up";
  if (inTower(ME.x, ME.z)) return "the lobby, at the foot of the tower";
  return `the street, ${Math.round(Math.hypot(ME.x - towX(), ME.z))} m from your building`;
};
function readoutHTML() { return `<b style="font-size:15px">A penthouse over the city</b><br>${whereWords()} · ${hourWords()}<br>` +
  `<span style="color:#9fb6cc">Drag to look · W A S D walk · Shift run · click anything · L labels${MRS.diag ? "<br>" + MRS.diag : ""}</span>`; }
// ---------- the wrist menu: a panel on your left controller, as in ear.js. Turn your left wrist toward you to read it; point the right
// controller at a button (its beam turns yellow) and pull the trigger. Growth speed is at the top, since that is what you reach for most. ----------
const WRIST = (() => { const c = document.createElement("canvas"); c.width = 768; c.height = 620; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2 * 620 / 768), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthTest: false, fog: false }));
  m.renderOrder = 70; m.visible = false; return { c, t, m, btn: [], hover: null, drawT: 0 }; })();
function wristItems() {
  const it = [["lift", "call the lift"], ["pent", "the lift to the penthouse"], ["street", "the lift to the street"],
    ["dawn", "dawn"], ["noon", "midday"], ["dusk", "evening"], ["night", "night"],
    ["timeslow", CLOCK.run > 1 / 500 ? "time: running" : "time: still"], ["labels", VIEW.labels ? "labels: on" : "labels: off"]];
  if (MRS.on) it.push(["fit", "fit to my room again"]);
  return it; }
function wristDraw() { const g = WRIST.c.getContext("2d"), W = 768, H = 620; g.clearRect(0, 0, W, H);
  g.fillStyle = "rgba(16,12,14,.94)"; g.beginPath(); g.roundRect(0, 0, W, H, 22); g.fill(); g.strokeStyle = "rgba(255,190,150,.55)"; g.lineWidth = 3; g.stroke();
  // the clock: how fast the melanoma is growing, and what day it is
  g.fillStyle = "#ffd8b8"; g.font = "600 34px -apple-system, Helvetica, sans-serif"; g.fillText(whereWords(), 24, 50);
  g.fillStyle = "#e8ddd6"; g.font = "28px -apple-system, Helvetica, sans-serif"; g.fillText(hourWords(), 24, 90);
  WRIST.btn = []; const it = wristItems();
  it.forEach(([id, label], i) => { const col = i % 2, row = Math.floor(i / 2), x = 14 + col * 374, y = 110 + row * 100, w = 362, h = 88;
    WRIST.btn.push({ id, x, y, w, h });
    g.fillStyle = WRIST.hover === id ? "#7a4a3a" : id === "slower" || id === "faster" ? "#4a2e2a" : "#30282a"; g.beginPath(); g.roundRect(x, y, w, h, 14); g.fill();
    g.fillStyle = "#f4ece6"; g.font = `600 ${label.length > 22 ? 24 : 30}px -apple-system, Helvetica, sans-serif`; g.textAlign = "center"; g.fillText(label, x + w / 2, y + h / 2 + 10, w - 20); g.textAlign = "left"; });
  WRIST.t.needsUpdate = true; }
function wristPress(id) {
  // calling it brings it to the floor you are on (it always went to the top, even when you were standing in the lobby)
  if (id === "lift") liftTo(ME.y > TOWER.H / 2 ? LIFT.P : LIFT.G); else if (id === "pent") liftTo(LIFT.P); else if (id === "street") liftTo(LIFT.G);
  else if (id === "dawn") CLOCK.hour = 6.2; else if (id === "noon") CLOCK.hour = 12.5;
  else if (id === "dusk") CLOCK.hour = 19.1; else if (id === "night") CLOCK.hour = 22.5;
  else if (id === "timeslow") CLOCK.run = CLOCK.run > 1 / 500 ? 1 / 5000 : 1 / 240;
  else if (id === "labels") VIEW.labels = !VIEW.labels;
  else if (id === "fit") { MRS.fitted = false; MRS.tryNow = true; }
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
const MRS = { on: false, placed: false, fitted: false, t0: 0, bounded: null, diag: "", mode: "inside" };
const canStick = () => !MRS.on || MRS.mode === "outside";
const ME = { x: 6.5, y: TOWER.H, z: 0, vy: 0 };
const toLocal = p => CITY.worldToLocal(p.clone());
const toWorld = p => CITY.localToWorld(p.clone());
// the building can be slid along to meet your room, so everything about it is measured from where it actually stands
const towX = () => TOWERG.position.x;
const inTower = (x, z) => Math.abs(x - towX()) < TOWER.w / 2 && Math.abs(z) < TOWER.d / 2;
const inCar = (x, z) => Math.abs(x - towX() - LIFT.x) < LIFT.w / 2 - 0.1 && Math.abs(z - LIFT.z) < LIFT.d / 2 - 0.1;
// the height of whatever you are standing on, in the city's own coordinates
function floorAt(x, z, y) {
  if (inCar(x, z) && y > LIFT.y - 1.2 && y < LIFT.y + 3) return LIFT.y;          // the lift car, wherever it is
  if (inTower(x, z) && y > TOWER.H - 2) return TOWER.H;                           // the penthouse floor
  if (inTower(x, z)) return GROUND_Y + 0.2;                                       // the tower's ground lobby
  return GROUND_Y + 0.16;                                                         // the street and its pavements
}
// ---------- what you cannot walk through ----------
// A list of upright boxes in the city's own coordinates, each with the range of heights it blocks. Walking into one slides you along it rather
// than stopping you dead. Without this you could walk out of the tower at 172 m and stroll through the buildings.
function solid(x, z, hw, hd, y0, y1, what) { SOLIDS.push({ x, z, hw, hd, y0, y1, what }); }
// the shaft where it opens onto a landing, as shaftAt() builds it: three walls, the walls either side of the doors and the pockets behind them,
// and the landing doors themselves, which hold you unless the car is standing at this floor with its doors open
function shaftSolids(T, Y, H, stopY) {
  const sx0 = LIFT.SX, sz0 = LIFT.d / 2 + 0.5, X = T + LIFT.x + sx0, jz = LIFT.d / 2 + 0.08, P = LIFT.POCKET;
  solid(T + LIFT.x - sx0, LIFT.z, 0.15, sz0 + 0.15, Y, Y + H, "the lift shaft");
  for (const s of [-1, 1]) { solid(T + LIFT.x, LIFT.z + s * sz0, sx0 + 0.15, 0.15, Y, Y + H, "the lift shaft");
    solid(X, LIFT.z + s * (jz + P) / 2, 0.15, (P - jz) / 2, Y, Y + H, "the wall by the lift");
    solid(X - 0.5, LIFT.z + s * (sz0 + 0.15 + P) / 2, 0.35, (P - sz0 - 0.15) / 2, Y, Y + H, "the wall by the lift"); }
  SOLIDS.push({ x: X, z: LIFT.z, hw: 0.08, hd: jz, y0: Y, y1: Y + H, what: "the lift's doors", liftStop: stopY });
}
function buildSolids() {
  SOLIDS.length = 0; const T = towX(), Y = TOWER.H, w = TOWER.w, d = TOWER.d;
  // the penthouse floor: its outside walls, with the glass counted as solid, and the lift shaft in the middle
  const t = 0.3;
  solid(T, d / 2, w / 2, t, Y, Y + 3, "the glass wall"); solid(T, -d / 2, w / 2, t, Y, Y + 3, "the glass wall");
  solid(T + w / 2, 0, t, d / 2, Y, Y + 3, "the glass wall");
  // the wall between your room and the hall, with its doorway left open; and, when there is no room of yours there, the building's own end wall
  for (const s2 of [-1, 1]) solid(T + HALLW.x0, s2 * (d + 1.6) / 4, 0.25, (d - 1.6) / 4, Y, Y + 3, "the wall by your door");
  if (!MRS.on) solid(T - w / 2, 0, t, d / 2, Y, Y + 3, "the end wall");
  shaftSolids(T, Y, 3.0, LIFT.P);
  // the hall's walls, with the doorways left open
  for (const s2 of [-1, 1]) { const zw = s2 * (HALLW.w / 2 + 0.1);
    let x = HALLW.x0; for (const dx of [...FLAT.xs, 99]) { const stop = Math.min(dx - FLAT.gap - 0.15, HALLW.x1);
      if (stop > x + 0.05) solid(T + (x + stop) / 2, zw, (stop - x) / 2, 0.2, Y, Y + 3, "the hall wall");
      x = Math.min(dx + FLAT.gap + 0.15, HALLW.x1); if (x >= HALLW.x1) break; } }
  // the doors of the other flats: solid while they are shut, open when they have swung
  // a door is solid while it is shut. The list is only rebuilt when the city changes, so the door itself is carried along and read each time
  for (const D of DOORS) SOLIDS.push({ x: T + D.x, z: D.z, hw: 0.55, hd: 0.1, y0: Y, y1: Y + 2.2, what: "a neighbour's door", door: D });
  // each flat's own walls, with its doorway left open, and the glass at its far end
  for (const D of DOORS) { const w2 = FLAT.hw, zFar = D.dz * (TOWER.d / 2 - 0.25), cz2 = (D.z + zFar) / 2, depth = Math.abs(zFar - D.z);
    solid(T + D.x - w2, cz2, 0.2, depth / 2, Y, Y + 3, "the flat's wall"); solid(T + D.x + w2, cz2, 0.2, depth / 2, Y, Y + 3, "the flat's wall");
    for (const sx2 of [-1, 1]) solid(T + D.x + sx2 * (w2 + FLAT.gap) / 2, D.z, (w2 - FLAT.gap) / 2, 0.2, Y, Y + 3, "the wall by the door");
    solid(T + D.x, zFar, w2, 0.15, Y, Y + 3, "the flat's window"); }
  // the lobby's walls are the stone base you see from the street, from the plaster inside to the stone outside (the walls that held you
  // were a metre inside the ones you saw), with the front door's opening left in them
  const IX = w / 2 - 0.75, BX = w / 2 + 0.6, IZ = d / 2 - 0.75, BZ = d / 2 + 0.6, E = TOWER.door;
  solid(T - (IX + BX) / 2, 0, (BX - IX) / 2, BZ, 0, 6, "the lobby wall");
  for (const s2 of [-1, 1]) { solid(T, s2 * (IZ + BZ) / 2, BX, (BZ - IZ) / 2, 0, 6, "the lobby wall");
    solid(T + (IX + BX) / 2, s2 * (E + BZ) / 2, (BX - IX) / 2, (BZ - E) / 2, 0, 6, "the lobby wall"); }
  SOLIDS.push({ x: T + LOBBYDOOR.x, z: 0, hw: 0.06, hd: E, y0: 0, y1: 3.2, what: "the front door", glass: LOBBYDOOR });
  shaftSolids(T, GROUND_Y, 5.25, LIFT.G);
  // the tower itself, from the street up: you cannot walk into it except through the door
  solid(T, 0, w / 2 + 0.6, d / 2 + 0.6, 6.2, Y - 0.6, "your building");
  SOLIDS[SOLIDS.length - 1].tower = true;   // the lift shaft runs through it: riding the car you are inside this block, and must not be pushed out
}
// the buildings of whatever blocks are loaded, so you cannot walk through them in the street: each building by itself. (It was one box round
// every building in the block, so the alleys and gaps between them were walls you could not see.)
function blockSolids() {
  const out = [];
  for (const [, G] of blocks) for (const S of G.userData.solids || []) out.push({ ...S, y0: 0, what: S.what || "a building", block: true });
  return out;
}
// slide along anything you walk into, instead of going through it
function collide(from, to, y) {
  const p = { x: to.x, z: to.z };
  const riding = inCar(to.x, to.z) && Math.abs(y - LIFT.y) < 3.5;
  for (const S of SOLIDS) { if (y < S.y0 - 0.1 || y > S.y1) continue; if (S.door && S.door.open > 0.35) continue; if (S.tower && riding) continue;
    if (S.glass && S.glass.open > 0.6) continue;
    if (S.liftStop !== undefined && Math.abs(LIFT.y - S.liftStop) < 0.02 && LIFT.open > 0.7) continue;
    // the margin is how far your shoulders stand off a wall. It is taken off BOTH sides of a doorway, so a 0.9 m door left a 0.33 m gap
    // you could not fit through: the openings are wider now and the margin is a person's half-width, not a third of a metre.
    const M = 0.18, dx = p.x - S.x, dz = p.z - S.z, ox = S.hw + M - Math.abs(dx), oz = S.hd + M - Math.abs(dz);
    if (ox > 0 && oz > 0) { if (ox < oz) p.x = S.x + Math.sign(dx || 1) * (S.hw + M); else p.z = S.z + Math.sign(dz || 1) * (S.hd + M); } }
  // in the car with its doors shut you stay in it: between floors there is nothing beyond them but the shaft
  if (inCar(from.x, from.z) && Math.abs(y - LIFT.y) < 1 && LIFT.open < 0.7) { const cx = towX() + LIFT.x, lx = LIFT.w / 2 - 0.15, lz = LIFT.d / 2 - 0.15;
    p.x = clampN(p.x, cx - lx, cx + lx); p.z = clampN(p.z, LIFT.z - lz, LIFT.z + lz); }
  return p;
}
function fitRoom(walls, ceil) { ROOM.walls = walls; ROOM.H = ceil && ceil > 2 ? ceil : 3.05; let cx = 0, cz = 0, n = 0;
  for (const w of walls) { cx += w.a[0] + w.b[0]; cz += w.a[1] + w.b[1]; n += 2; } if (n) { ROOM.cx = cx / n; ROOM.cz = cz / n; } }
function settle() {
  const user = camera.getWorldPosition(V3()), f = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())).setY(0);
  if (f.lengthSq() < 1e-6) f.set(0, 0, -1); f.normalize();
  if (MRS.on && !MRS.fitted) {   // nothing known about your room yet: stand the lock a step in front of you
    const C = user.clone().setY(0).addScaledVector(f, 1.7);
    buildLock(C, f, V3(-f.z, 0, f.x)); placeWorldFromLock(C, f.clone().negate()); MRS.mode = "inside"; }
  const L = toLocal(user); ME.x = L.x; ME.z = L.z; ME.y = floorAt(L.x, L.z, L.y);
}
function tryFit() {
  const fr = renderer.xr.getFrame(), ref = renderer.xr.getReferenceSpace(); if (!fr || !ref) return false;
  const planes = fr.detectedPlanes ? fr.detectedPlanes.size : -1;
  if (planes > 0) { const PL = collectPlanes(fr, ref);
    if (PL.length && mrFit(PL)) { MRS.fitted = true; MRS.nPlanes = planes; MRS.mode = "inside";
      const r = roomFromPlanes(fr, ref, camera.getWorldPosition(V3())); if (r.walls.length >= 3) fitRoom(r.walls, r.ceil);
      MRS.diag = `room setup: ${planes} planes, ${MRFIT.userData.wins || 0} windows`; return true; } }
  MRS.diag = `room scan: ${planes < 0 ? "not offered" : planes + " planes"}`; return false;
}
// ---------- walking ----------
let started = false, yaw = Math.PI / 2, pitch = 0, drag = null, frame = 0; const keys = {}, prevB = {};
addEventListener("keydown", e => { keys[e.code] = true; if (e.code === "KeyL") VIEW.labels = !VIEW.labels; });
addEventListener("keyup", e => { keys[e.code] = false; });
renderer.domElement.addEventListener("pointerdown", e => { begin(); drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; });
addEventListener("pointermove", e => { if (!drag) return; yaw -= (e.clientX - drag.x) * 0.005; pitch = clampN(pitch - (e.clientY - drag.y) * 0.005, -1.4, 1.4); drag.x = e.clientX; drag.y = e.clientY; });
addEventListener("pointerup", e => { if (drag && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 4 && e.target === renderer.domElement) { const rc = new THREE.Raycaster(); rc.camera = camera; rc.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1), camera); pickRay(rc.ray.origin, rc.ray.direction); } drag = null; });
function moveMe(dt) {
  const vr = renderer.xr.isPresenting;
  if (!vr) { const f = V3(-Math.sin(yaw), 0, -Math.cos(yaw)), r = V3(-f.z, 0, f.x);
    const mv = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), st = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), sp = keys.ShiftLeft ? 9 : 3.2;
    const want = { x: ME.x + (f.x * mv + r.x * st) * sp * dt, z: ME.z + (f.z * mv + r.z * st) * sp * dt };
    const got = collide({ x: ME.x, z: ME.z }, want, ME.y); ME.x = got.x; ME.z = got.z; }
  else { // in the headset your own steps are yours: the rig is pushed back out of anything you walk into
    const h = toLocal(camera.getWorldPosition(V3())); const got = collide({ x: ME.x, z: ME.z }, { x: h.x, z: h.z }, ME.y);
    if (canStick() && (Math.abs(got.x - h.x) > 0.001 || Math.abs(got.z - h.z) > 0.001)) {
      const push = toWorld(V3(got.x, 0, got.z)).sub(toWorld(V3(h.x, 0, h.z))); rig.position.add(push); }
    ME.x = got.x; ME.z = got.z; }
  // standing in the lift you ride it rigidly: easing toward its floor let you fall behind a car doing 6.5 m/s, and once you were 3 m above it
  // the program decided you had left it and dropped you to the lobby, and the building's wall then pushed you out into the street
  if (inCar(ME.x, ME.z) && Math.abs(ME.y - LIFT.y) < 3.5) ME.y = LIFT.y;
  else { const fl = floorAt(ME.x, ME.z, ME.y); ME.y += (fl - ME.y) * Math.min(1, dt * 9); }
}
function pickRay(o, d) { const rc = new THREE.Raycaster(o, d, 0, 60); rc.camera = camera;
  const hits = rc.intersectObjects([CITY], true).filter(h => h.object.visible && h.object.userData.kind);
  const h = hits[0]; if (!h) return;
  const k = h.object.userData.kind;
  if (k === "liftbtn") { liftTo(h.object.userData.floorY); return; }
  if (k === "liftcall") { liftTo(h.object.userData.floorY); return; }
  const names = { building: "a building", tower: "your building: 48 floors, 172.8 m to the roof", road: "the street", walk: "the pavement",
    tree: "a tree", park: "a park", window: "the penthouse floor's glass wall", floor: "the floor", liftdoor: "the lift's landing doors",
    shaft: "the lift shaft", liftfloor: "the lift car", roof: "a roof", entrance: "the way out to the street" };
  if (names[k]) say(names[k], 4);
}
// ---------- the sky, the sun and the time of day ----------
// six lights that move to the nearest lamp posts, so the street is lit at night without a thousand lights in the scene
const STREETL = []; for (let k = 0; k < 6; k++) { const l = new THREE.PointLight(0xffe0a8, 0, 26, 1.2); l.visible = false; CITY.add(l); STREETL.push(l); }
function streetLights(x, z, night) {
  // the lamp posts stand four to a block, at the middle of each side of its pavement: find the ones actually nearest you and light those
  const i0 = Math.round(x / SPAN), j0 = Math.round(z / SPAN), cand = [];
  for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++)
    for (let k = 0; k < 4; k++) { const a = k / 4 * 6.2832;
      const lx = i * SPAN + Math.cos(a) * (BLOCK / 2 + 3.2), lz = j * SPAN + Math.sin(a) * (BLOCK / 2 + 3.2);
      cand.push({ lx, lz, d: (lx - x) * (lx - x) + (lz - z) * (lz - z) }); }
  cand.sort((a, b) => a.d - b.d);
  for (let k = 0; k < STREETL.length; k++) { const L = STREETL[k], c = cand[k];
    if (!c || night <= 0.05) { L.visible = false; continue; }
    L.position.set(c.lx, 6.4, c.lz); L.intensity = night * 40; L.distance = 34; L.visible = true; }
}
const SKY = new THREE.Mesh(new THREE.SphereGeometry(1800, 24, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: true, transparent: false, fog: false }));
SKY.material.color.set(0x1b2740); SKY.renderOrder = -900; SKY.userData.kind = "sky"; CITY.add(SKY);
// the sky belongs to the city, not to the scene: in mixed reality it has to be masked with everything else, or it is painted over your room
// (it filled the headset with a dusk-red dome and you never saw the room at all)
function skyStep(dt) {
  CLOCK.hour = (CLOCK.hour + dt * 24 * CLOCK.run) % 24;
  const h = CLOCK.hour;
  // the sun's height through the day, and how red it is near the horizon
  const alt = Math.sin((h - 6) / 12 * Math.PI);                     // +1 at midday, 0 at 6 and 18, below 0 at night
  const day = clampN(alt * 3.2, 0, 1), low = clampN(1 - Math.abs(alt) * 4.5, 0, 1) * clampN(alt * 12 + 1.2, 0, 1);
  // daylight: a strong sun and a bright sky, so the city is not grey mush at noon
  SUN.intensity = 3.1 * day + 0.05;
  SUN.color.setHSL(0.09, 0.55 * low, 0.5 + 0.5 * (1 - low));
  // daylight bounces off the streets and the buildings opposite; at night a lit city is never black either - its own light is in the air
  HEMI.intensity = 0.85 + 1.4 * day;
  HEMI.color.set(day > 0.2 ? 0xdceeff : 0x55637e); HEMI.groundColor.set(day > 0.2 ? 0x5a5348 : 0x3a3630);
  renderer.toneMappingExposure = 1.0 + 0.25 * day;
  const az = (h / 24) * 6.2832 + 1.0;
  SUN.position.set(Math.cos(az) * 420, Math.max(0.03, alt) * 520, Math.sin(az) * 420);
  // the sky: deep blue overhead at noon, orange along the horizon at dawn and dusk, near black at night
  const night = new THREE.Color(0x0a1020), noon = new THREE.Color(0x7fb2e8), fire = new THREE.Color(0xe08a4a);
  const c = night.clone().lerp(noon, day).lerp(fire, low * 0.75);
  SKY.material.color.copy(c); scene.background = MRS.on ? null : c;
  if (scene.fog) { scene.fog.color.copy(c).lerp(new THREE.Color(0xffffff), day * 0.12); scene.fog.near = 260; scene.fog.far = 1500 + 900 * day; }
  SKY.position.set(ME.x, 0, ME.z);
  facadeLight(clampN(1.15 - day * 1.15, 0.04, 1.15));
  LAMPM.emissiveIntensity = clampN(0.95 - day * 0.92, 0.02, 0.95);
  streetLights(ME.x, ME.z, clampN(1 - day * 1.3, 0, 1));
}
scene.fog = new THREE.Fog(0x1b2740, 220, 1700);
// ---------- the headset ----------
const CTRL = [0, 1].map(i => { const c = renderer.xr.getController(i); rig.add(c);
  c.addEventListener("connected", e => { c.userData.hand = e.data.handedness; });
  c.addEventListener("selectstart", () => { const o = c.getWorldPosition(V3()), d = V3(0, 0, -1).applyQuaternion(c.getWorldQuaternion(new THREE.Quaternion()));
    if (c.userData.hand === "right") { const id = wristHitId(o, d); if (id) { wristPress(id); return; } if (id === null) return; }
    pickRay(o, d); }); return c; });
async function enterXR(mode) {
  const s = await navigator.xr.requestSession(mode, { optionalFeatures: ["local-floor", "bounded-floor", "plane-detection"] });
  renderer.xr.setReferenceSpaceType("local-floor"); await renderer.xr.setSession(s); begin(); camera.position.set(0, 0, 0);
  MRS.on = mode === "immersive-ar"; MRS.placed = false; MRS.fitted = false; MRS.t0 = 0; MRS.mode = "inside";
  scene.background = MRS.on ? null : BG; rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0);
  if (!MRS.on) { CITY.position.set(0, 0, 0); CITY.rotation.set(0, 0, 0); CITY.updateMatrixWorld(true); MRS.placed = true;
    rig.position.set(towX() + 6.5, TOWER.H, 0); }
  try { s.requestReferenceSpace("bounded-floor").then(b => { MRS.bounded = b; }).catch(() => {}); } catch (e) {}
  s.addEventListener("end", () => { MRS.on = false; MRS.placed = false; scene.background = BG; setPortal(false); begin(); });
}
const VRB = document.getElementById("vr"), ARB = document.createElement("button");
ARB.style.cssText = "display:none;position:fixed;right:18px;bottom:70px;z-index:6;padding:12px 20px;font:600 15px -apple-system,sans-serif;border:0;border-radius:10px;background:#2a5a8a;color:#fff;cursor:pointer";
document.body.appendChild(ARB);
if (navigator.xr) { navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (ok && VRB) { VRB.textContent = "Enter VR: the penthouse"; VRB.style.display = "block"; VRB.onclick = () => enterXR("immersive-vr"); } }).catch(() => {});
  navigator.xr.isSessionSupported("immersive-ar").then(ok => { if (ok) { ARB.textContent = "Enter mixed reality: your room is the penthouse"; ARB.style.display = "block"; ARB.onclick = () => enterXR("immersive-ar"); } }).catch(() => {}); }
function begin() { if (started) return; started = true; document.getElementById("intro")?.classList.add("gone");
  if (!renderer.xr.isPresenting) { CITY.position.set(0, 0, 0); CITY.rotation.set(0, 0, 0); CITY.updateMatrixWorld(true); MRS.placed = true;
    ME.x = towX() + 6.5; ME.z = 0; ME.y = TOWER.H; yaw = -Math.PI / 2; }
  say("You are on the top floor of a tower, 172.8 m over the city. The lift is along the hall. Drag to look, W A S D to walk, click anything.", 10); }
// ---------- each frame ----------
const clock = new THREE.Clock();
function step(what, fn) { try { fn(); } catch (e) { if (!FAIL.err) { FAIL.err = what + ": " + e.message; console.error(e); } } }
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05), vr = renderer.xr.isPresenting; frame++;
  if (msgT > 0 && (msgT -= dt) <= 0) MSG.style.display = "none";
  if (vr && MRS.on && !MRS.fitted && (MRS.tryNow || frame % 36 === 0)) { MRS.tryNow = false; step("the room scan", tryFit); }
  // the lift moves first and you with it, so you ride where the car is this frame, not where it was the frame before
  step("the lift", () => liftStep(dt));
  step("walking", () => moveMe(dt));
  YOURS.visible = !MRS.on;
  step("the doors", () => doorStep(dt));
  step("the sky", () => skyStep(dt));
  // the controllers: once you are out of your room the sticks carry you, as they do in the other programs. (They were never wired up here at
  // all, so going through the light lock left you with nothing but your own feet.)
  if (vr) step("the controllers", () => { window.__hasSticks = true;
    pokeStep(dt, CTRL.filter(c => c.userData.hand).map(c => c.getWorldPosition(V3())));
    for (const src of renderer.xr.getSession()?.inputSources || []) { const gp = src.gamepad; if (!gp) continue;
      const ax = gp.axes.length >= 4 ? gp.axes[2] : gp.axes[0], ay = gp.axes.length >= 4 ? gp.axes[3] : gp.axes[1];
      if (src.handedness === "left") {
        if (canStick() && Math.hypot(ax, ay) > 0.15) { const q = camera.getWorldQuaternion(new THREE.Quaternion());
          const f = V3(0, 0, -1).applyQuaternion(q).setY(0).normalize(), r = V3(-f.z, 0, f.x);
          const sp = gp.buttons[1] && gp.buttons[1].pressed ? 7.5 : 3.0;      // squeeze the grip to run
          rig.position.addScaledVector(f, -ay * dt * sp).addScaledVector(r, ax * dt * sp); } }
      else {
        if (canStick() && Math.abs(ax) > 0.7 && !prevB.turn) { prevB.turn = true; const h = camera.getWorldPosition(V3()), a3 = -Math.sign(ax) * Math.PI / 6;
          rig.position.sub(h); rig.position.applyAxisAngle(V3(0, 1, 0), a3); rig.position.add(h); rig.rotation.y += a3; }
        else if (Math.abs(ax) < 0.3) prevB.turn = false;
        // standing in the lift, the right stick works it too: push it forward to go up, pull it back to go down
        if (inCar(ME.x, ME.z) && Math.abs(ME.y - LIFT.y) < 1.4 && Math.abs(ay) > 0.7 && Math.abs(ax) < 0.4 && !prevB.lift) { prevB.lift = true; liftTo(ay > 0 ? LIFT.G : LIFT.P); }
        else if (Math.abs(ay) < 0.3) prevB.lift = false; } } });
  if (vr && MRS.on && MRS.placed) step("the way through", () => { lockStep(dt); setPortal(MRS.mode === "inside");
    if (MRFIT.userData.mod) MRFIT.userData.mod.visible = MRS.mode === "outside"; });
  else if (PORTAL.on) step("the mask", () => setPortal(false));
  step("the street", () => lifeStep(dt, ME.x, ME.z));
  step("the city", () => { const n0 = blocks.size; cityStep(V3(ME.x, 0, ME.z), ME.y > TOWER.H - 20 ? 7 : 4);
    if (blocks.size !== n0 || !SOLIDS.length) { buildSolids(); for (const b of blockSolids()) SOLIDS.push(b); } });
  step("the wrist menu", () => wristStep(dt));
  if (vr) { const wy = toWorld(V3(ME.x, ME.y, ME.z)).y; rig.position.y = inCar(ME.x, ME.z) ? wy : rig.position.y + (wy - rig.position.y) * Math.min(1, dt * 9); }
  else { const p = toWorld(V3(ME.x, ME.y + 1.65, ME.z)); camera.position.copy(p); camera.rotation.set(pitch, yaw + CITY.rotation.y, 0, "YXZ"); }
  step("the readout", () => { if (frame % 15 === 0) PANELDIV.innerHTML = readoutHTML(); });
  renderer.render(scene, camera);
});
