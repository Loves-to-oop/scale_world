// family.js -- a family tree in 3D, in your room (mixed reality). Time runs left to right: each person is a bar from their birth to their death,
// at their birth year; husband and wife are joined where they married, and a line runs from each couple to each child's birth. Height and depth
// are free, so the layout (family_data/make_family.py, a force layout) can keep relatives together and the lines from crossing, which a family tree
// on paper cannot. Point at anyone for their card; their ancestors light up gold and their descendants blue. Built into family.html by build.py.
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 2)); renderer.setSize(innerWidth, innerHeight); renderer.xr.enabled = true; document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.02, 100), rig = new THREE.Group(); rig.add(camera); scene.add(rig);
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clampN = THREE.MathUtils.clamp;
const BG = new THREE.Color(0x15191e); scene.background = BG;
scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.6)); const dl = new THREE.DirectionalLight(0xffffff, 1.2); dl.position.set(1, 3, 2); scene.add(dl);

// ---------- the data and the scale ----------
const PE = FAMILY.people, FA = FAMILY.fams, N = PE.length;
const Y0 = Math.min(...PE.map(p => p.b)), Y1 = Math.max(...PE.map(p => p.d || p.b + 60)), YMID = (Y0 + Y1) / 2;
const KX = 0.016;   // 1.6 cm a year: two centuries is about 3.5 m across your room
const X = yr => (yr - YMID) * KX, HY = 0.62, HZ = 0.95;   // the layout's -1..1 spread to metres
const pos = p => V3(X(p.b), p.y * HY, p.z * HZ);
const surname = p => { const w = p.n.split(" "); return w.length > 1 ? w[w.length - 1] : p.n; };
// families: each person's parents, spouses and children
const PAR = PE.map(() => []), KID = PE.map(() => []), SPO = PE.map(() => []), FOF = PE.map(() => []);
FA.forEach((f, k) => { const par = [f.h, f.w].filter(v => v != null); for (const c of f.ch) { PAR[c].push(...par); for (const q of par) KID[q].push(c); }
  if (f.h != null && f.w != null) { SPO[f.h].push([f.w, k]); SPO[f.w].push([f.h, k]); } for (const q of par) FOF[q].push(k); });
// the year each couple married: recorded, or just before their first child, or when the younger was about 24
const marYear = f => f.m || (f.ch.length ? Math.min(...f.ch.map(c => PE[c].b)) - 1 : Math.max(...[f.h, f.w].filter(v => v != null).map(v => PE[v].b)) + 24);

// ---------- the tree ----------
const TREE = new THREE.Group(); scene.add(TREE);
const COLORS = { CZ: new THREE.Color(0xd8643e), US: new THREE.Color(0x4a8ee0), "?": new THREE.Color(0x9aa0a6), "": new THREE.Color(0x8a8f94) };
let COLOR_BY = "place";
const SURN = (() => { const c = {}; for (const p of PE) c[surname(p)] = (c[surname(p)] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1]).map(e => e[0]); })();
const surnColor = s => new THREE.Color().setHSL((SURN.indexOf(s) * 0.137) % 1, 0.6, 0.55);
function personColor(p) { if (COLOR_BY === "place") return COLORS[p.c] ?? COLORS[""]; if (COLOR_BY === "sex") return new THREE.Color(p.s === "F" ? 0xd86aa8 : p.s === "M" ? 0x5a9ad8 : 0x9aa0a6); return surnColor(surname(p)); }
// lives: a thin bar from birth to death (a fainter stub where the death year is not known)
const BAR = new THREE.BoxGeometry(1, 1, 1); BAR.translate(0.5, 0, 0);
const LIFE = new THREE.InstancedMesh(BAR, new THREE.MeshStandardMaterial({ roughness: 0.6 }), N), STUB = new THREE.InstancedMesh(BAR, new THREE.MeshStandardMaterial({ roughness: 0.6, transparent: true, opacity: 0.28, depthWrite: false }), N);
const DOT = new THREE.InstancedMesh(new THREE.SphereGeometry(0.013, 12, 8), new THREE.MeshStandardMaterial({ roughness: 0.4 }), N);   // the birth: what you point at
TREE.add(LIFE, STUB, DOT); const m4 = new THREE.Matrix4(), _c = new THREE.Color();
function lifeLen(p) { return p.d ? Math.max(1, p.d - p.b) : null; }
function buildBars() { for (let i = 0; i < N; i++) { const p = PE[i], q = pos(p), L = lifeLen(p);
    m4.makeScale(L ? L * KX : 0.0001, 0.007, 0.007).setPosition(q); LIFE.setMatrixAt(i, m4); m4.makeScale(L ? 0.0001 : 45 * KX, 0.006, 0.006).setPosition(q); STUB.setMatrixAt(i, m4);
    m4.makeTranslation(q.x, q.y, q.z); DOT.setMatrixAt(i, m4); }
  LIFE.instanceMatrix.needsUpdate = STUB.instanceMatrix.needsUpdate = DOT.instanceMatrix.needsUpdate = true; recolor(); }
let SEL = -1, HI = null, SURNHI = null;   // the chosen person; their relatives { anc:Set, des:Set }; a surname picked out
function recolor() { for (let i = 0; i < N; i++) { const p = PE[i]; _c.copy(personColor(p)); let k = 1;
    if (HI) k = i === SEL ? 1.6 : HI.anc.has(i) || HI.des.has(i) || HI.near.has(i) ? 1.15 : 0.28; if (SURNHI && surname(p) !== SURNHI) k *= 0.25;
    if (p.be) k *= 0.8;   // a birth year estimated from relatives: a little paler
    _c.multiplyScalar(k); LIFE.setColorAt(i, _c); STUB.setColorAt(i, _c); DOT.setColorAt(i, i === SEL ? new THREE.Color(0xffffff) : _c); }
  for (const m of [LIFE, STUB, DOT]) m.instanceColor.needsUpdate = true; }
// the family lines: spouses joined at their marriage year, and a curve from the couple to each child's birth
const LINES = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85 })); TREE.add(LINES);
const HILINES = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true })); TREE.add(HILINES);
function famGeometry(filter, colFn) { const P = [], C = [];
  const seg = (a, b, col) => { P.push(a.x, a.y, a.z, b.x, b.y, b.z); C.push(col.r, col.g, col.b, col.r, col.g, col.b); };
  FA.forEach((f, k) => { if (filter && !filter(f, k)) return; const my = marYear(f), xm = X(my), par = [f.h, f.w].filter(v => v != null).map(v => V3(xm, PE[v].y * HY, PE[v].z * HZ));
    const hub = par.length ? par.reduce((a, b) => a.add(b), V3()).multiplyScalar(1 / par.length) : null, col = colFn(f, k);
    if (par.length === 2) seg(par[0], par[1], col.clone().multiplyScalar(1.2));
    if (!hub) return; for (const c of f.ch) { const e = pos(PE[c]), mid = V3((hub.x + e.x) / 2, hub.y, hub.z); let prev = hub;
      for (let s = 1; s <= 10; s++) { const t = s / 10, a = hub.clone().multiplyScalar((1 - t) ** 2).add(mid.clone().multiplyScalar(2 * t * (1 - t))).add(e.clone().multiplyScalar(t * t)); seg(prev, a, colFn(f, k, c)); prev = a; } } });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); return g; }
function buildLines() { LINES.geometry.dispose(); LINES.geometry = famGeometry(null, (f, k, c) => (c != null ? personColor(PE[c]) : new THREE.Color(0xc8c0b0)).clone().multiplyScalar(HI || SURNHI ? 0.3 : 1.15)); }
// the time line along the floor of the tree, every 10 years, labelled every 50
const RULER = new THREE.Group(); TREE.add(RULER);
{ const yR = -HY - 0.12, P = []; P.push(X(Y0 - 5), yR, 0, X(Y1 + 5), yR, 0); for (let y = Math.ceil((Y0 - 5) / 10) * 10; y <= Y1 + 5; y += 10) { const big = y % 50 === 0, h = big ? 0.06 : 0.025; P.push(X(y), yR, 0, X(y), yR + h, 0); if (big) RULER.add(textSprite(String(y), 0.13, "#ffe9a8", V3(X(y), yR - 0.05, 0))); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); RULER.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffe9a8 })));
  RULER.add(textSprite("time →", 0.1, "#cfd8de", V3(X(Y1 + 5) + 0.12, yR, 0))); }
function textSprite(t, h, col, at, bg) { const c = document.createElement("canvas"), g = c.getContext("2d"); g.font = "600 48px -apple-system,Helvetica,sans-serif"; const w = Math.ceil(g.measureText(t).width) + 28; c.width = w; c.height = 64;
  if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, 64, 14); g.fill(); } g.font = "600 48px -apple-system,Helvetica,sans-serif"; g.fillStyle = col; g.fillText(t, 14, 48);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false, transparent: true })); s.scale.set(h * w / 64, h, 1); s.position.copy(at); s.renderOrder = 20; return s; }
// name labels: only near you (or picked out), made as needed and kept
const LABELS = new THREE.Group(); TREE.add(LABELS); const LCACHE = new Map();
function nameLabel(i) { let s = LCACHE.get(i); if (!s) { const p = PE[i]; s = textSprite(p.n + "  " + p.b + (p.be ? "?" : "") + "–" + (p.d ?? ""), 0.019, "#f2f5f7", V3(), "rgba(12,18,24,0.72)"); s.center.set(0, 0.5); LCACHE.set(i, s); } const q = pos(PE[i]); s.position.set(q.x + 0.018, q.y + 0.012, q.z); return s; }
let LABEL_MODE = "near";   // near | all | off
const _cw = V3(), _lw = V3();
function updateLabels() { LABELS.children.length = 0; if (LABEL_MODE === "off" && SEL < 0) return; const want = new Set();
  if (SEL >= 0) { want.add(SEL); for (const s of [PAR[SEL], KID[SEL], SPO[SEL].map(e => e[0])]) for (const i of s) want.add(i); }
  if (LABEL_MODE === "all") for (let i = 0; i < N; i++) want.add(i);
  else if (LABEL_MODE === "near") { camera.getWorldPosition(_cw); TREE.worldToLocal(_lw.copy(_cw)); const sc = TREE.scale.x, d = []; for (let i = 0; i < N; i++) { const q = pos(PE[i]); d.push([q.distanceTo(_lw) * sc, i]); } d.sort((a, b) => a[0] - b[0]); for (let k = 0; k < 12 && d[k][0] < 1.1; k++) want.add(d[k][1]); }
  for (const i of want) LABELS.add(nameLabel(i)); }

// ---------- choosing someone: their card, and their ancestors and descendants lit up ----------
function relatives(i) { const anc = new Set(), des = new Set(), near = new Set(); const up = [i], dn = [i];
  while (up.length) { const k = up.pop(); for (const q of PAR[k]) if (!anc.has(q)) { anc.add(q); up.push(q); } }
  while (dn.length) { const k = dn.pop(); for (const q of KID[k]) if (!des.has(q)) { des.add(q); dn.push(q); } }
  for (const [s] of SPO[i]) near.add(s); return { anc, des, near }; }
function select(i) { SEL = i; HI = i >= 0 ? relatives(i) : null; recolor(); buildLines();
  HILINES.geometry.dispose(); HILINES.geometry = i >= 0 ? famGeometry((f) => [f.h, f.w].some(v => v === i || HI.anc.has(v)) || [f.h, f.w].some(v => v === i || HI.des.has(v)), (f, k, c) => {
    const up = [f.h, f.w].some(v => HI.anc.has(v)) && (c == null || c === i || HI.anc.has(c)); return new THREE.Color(up ? 0xffc84a : 0x5ad0ff); }) : new THREE.BufferGeometry();
  showCard(i); panelKey = ""; }
const life = p => `${p.bd || (p.b + (p.be ? " (estimated)" : ""))}${p.bp ? ", " + p.bp : ""}` ;
function cardText(i) { if (i < 0) return null; const p = PE[i], nm = j => PE[j].n + " (" + PE[j].b + (PE[j].be ? "?" : "") + ")";
  const L = [p.n, "Born: " + life(p), p.dead || p.d ? "Died: " + (p.dd || (p.d ?? "date not recorded")) + (p.dp ? ", " + p.dp : "") : "Death: not recorded"];
  if (PAR[i].length) L.push("Parents: " + PAR[i].map(nm).join("; "));
  for (const [s, k] of SPO[i]) { const f = FA[k]; L.push("Married " + nm(s) + (f.md ? ", " + f.md : "") + (f.mp ? ", " + f.mp : "")); }
  if (KID[i].length) L.push("Children (" + KID[i].length + "): " + KID[i].map(nm).join("; "));
  if (HI) L.push(`${HI.anc.size} ancestors in this tree (gold), ${HI.des.size} descendants (blue)`); return L; }
const CARDH = document.createElement("div"); CARDH.style.cssText = "position:fixed;right:14px;top:12px;z-index:3;width:min(420px,40vw);background:rgba(10,20,28,.9);color:#e8eef2;font:14px/1.45 -apple-system,Helvetica,sans-serif;padding:12px 16px;border-radius:10px;display:none"; document.body.appendChild(CARDH);
const CARD3 = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 640; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.2625), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, toneMapped: false })); m.renderOrder = 40; m.visible = false; scene.add(m); return { c, t, m }; })();
const wrapText = (g, text, x, y, maxW, lh, maxY) => { let line = ""; for (const w of text.split(" ")) { if (g.measureText(line + w).width > maxW) { g.fillText(line, x, y); line = ""; y += lh; if (y > maxY) return y; } line += w + " "; } g.fillText(line, x, y); return y + lh; };
function showCard(i) { const L = cardText(i); if (!L) { CARDH.style.display = "none"; CARD3.m.visible = false; return; }
  CARDH.innerHTML = "<b style='font-size:18px;color:#ffe9a8'>" + L[0] + "</b><br>" + L.slice(1).join("<br>"); CARDH.style.display = renderer.xr.isPresenting ? "none" : "block";
  const g = CARD3.c.getContext("2d"); g.clearRect(0, 0, 1024, 640); g.fillStyle = "rgba(10,20,28,.92)"; g.beginPath(); g.roundRect(0, 0, 1024, 640, 24); g.fill();
  g.fillStyle = "#ffe9a8"; g.font = "700 46px -apple-system,sans-serif"; g.fillText(L[0], 28, 62); g.fillStyle = "#e8eef2"; g.font = "28px -apple-system,sans-serif"; let y = 112; for (const s of L.slice(1)) { y = wrapText(g, s, 28, y, 968, 34, 620); if (y > 620) break; }
  CARD3.t.needsUpdate = true; if (renderer.xr.isPresenting) { CARD3.m.visible = true; placeCard(i); } }
function placeCard(i) { const q = TREE.localToWorld(pos(PE[i])), head = camera.getWorldPosition(V3()), side = V3().subVectors(q, head).cross(V3(0, 1, 0)).normalize();
  CARD3.m.position.copy(q).addScaledVector(side, -0.28).add(V3(0, 0.16, 0)).lerp(head, 0.25); CARD3.m.lookAt(head); }

// ---------- the panel (wrist in the headset; a bar on a screen) ----------
function buttons() { return [["color", "Colour: " + { place: "birthplace", surname: "surname", sex: "man / woman" }[COLOR_BY]], ["lab", "Names: " + LABEL_MODE], ["surn", "Pick out: " + (SURNHI ?? "nobody")], ["fraun", "Fraundorfs", SURNHI === "Fraundorf"],
  ["clear", "Clear choice"], ["big", "Bigger"], ["small", "Smaller"], ["reset", "Put it in front of me"]]; }
function press(id) { if (id === "color") { COLOR_BY = { place: "surname", surname: "sex", sex: "place" }[COLOR_BY]; recolor(); buildLines(); }
  else if (id === "lab") LABEL_MODE = { near: "all", all: "off", off: "near" }[LABEL_MODE];
  else if (id === "surn") { const k = SURNHI ? SURN.indexOf(SURNHI) + 1 : 0; SURNHI = k < Math.min(SURN.length, 14) ? SURN[k] : null; recolor(); buildLines(); }
  else if (id === "fraun") { SURNHI = SURNHI === "Fraundorf" ? null : "Fraundorf"; recolor(); buildLines(); }
  else if (id === "clear") select(-1); else if (id === "big") TREE.scale.multiplyScalar(1.25); else if (id === "small") TREE.scale.multiplyScalar(0.8); else if (id === "reset") placeTree();
  panelKey = ""; drawBar(); }
const BARH = document.createElement("div"); BARH.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:2;background:rgba(10,24,36,.92);padding:7px 10px;display:none;flex-wrap:wrap;gap:6px 10px;align-items:center;font:13px -apple-system,sans-serif;color:#9ab"; document.body.appendChild(BARH);
function drawBar() { BARH.innerHTML = ""; for (const [id, lab, on] of buttons()) { const b = document.createElement("button"); b.textContent = lab; b.style.cssText = `font:600 13px -apple-system,sans-serif;padding:5px 9px;border:0;border-radius:7px;background:${on ? "#2e6a5a" : "#243846"};color:#e6f3f9;cursor:pointer`; b.onclick = e => { e.stopPropagation(); press(id); }; BARH.appendChild(b); }
  const k = document.createElement("span"); k.innerHTML = COLOR_BY === "place" ? "<b style='color:#d8643e'>■</b> born in Bohemia / Europe &nbsp; <b style='color:#4a8ee0'>■</b> born in America &nbsp; <b style='color:#8a8f94'>■</b> not recorded" : ""; BARH.appendChild(k); }
const PANEL = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 420; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const me = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24 * 420 / 1024), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthTest: false })); me.renderOrder = 60; me.visible = false; return { c, t, me }; })();
let PBTN = [], HOVER = null, panelKey = "";
function drawPanel() { const key = [HOVER, COLOR_BY, LABEL_MODE, SURNHI, SEL].join(); if (key === panelKey) return; panelKey = key; const g = PANEL.c.getContext("2d"); g.clearRect(0, 0, 1024, 420); g.fillStyle = "rgba(10,24,36,.93)"; g.beginPath(); g.roundRect(0, 0, 1024, 420, 22); g.fill();
  PBTN = []; buttons().forEach(([id, lab, on], i) => { const w = 244, h = 70, x = 12 + (i % 4) * 251, y = 14 + Math.floor(i / 4) * 80; PBTN.push({ id, x, y, w, h }); g.fillStyle = HOVER === id ? "#3e5a6e" : on ? "#2e6a5a" : "#203442"; g.beginPath(); g.roundRect(x, y, w, h, 10); g.fill(); g.fillStyle = "#fff"; g.font = "600 25px -apple-system,sans-serif"; wrapText(g, lab, x + 10, y + 30, w - 16, 27, y + h); });
  g.fillStyle = "#cfdbe3"; g.font = "23px -apple-system,sans-serif"; wrapText(g, "Point and pull the trigger: someone's card. Squeeze the grip to take hold of the tree and move or turn it. Right stick: bigger / smaller. Orange: born in Bohemia; blue: born in America; grey: not recorded. Gold lines: ancestors; blue: descendants.", 16, 205, 990, 29, 410); PANEL.t.needsUpdate = true; }

// ---------- placing the tree, and the controls ----------
function placeTree() { if (renderer.xr.isPresenting) { const head = camera.getWorldPosition(V3()), f = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize();
    TREE.position.copy(head).addScaledVector(f, 1.3).setY(1.25); TREE.rotation.set(0, Math.atan2(-f.x, -f.z), 0); TREE.scale.setScalar(1); }
  else { TREE.position.set(0, 1.25, 0); TREE.rotation.set(0, 0, 0); TREE.scale.setScalar(1); } }
let started = false, orbit = { yaw: 0, pitch: 0.12, dist: 3.8 }, drag = null;
function begin() { if (started) return; started = true; document.getElementById("intro")?.classList.add("gone"); BARH.style.display = renderer.xr.isPresenting ? "none" : "flex"; buildBars(); buildLines(); placeTree(); drawBar(); }
document.getElementById("intro")?.addEventListener("click", () => { if (IS_HEADSET && AR_OK && !renderer.xr.isPresenting) enterXR("immersive-ar"); else begin(); });
const ray = new THREE.Raycaster(); ray.params.Points = { threshold: 0.01 };
function pickRay(o, d) { ray.set(o, d); const hit = ray.intersectObject(DOT, false)[0]; if (hit) { select(hit.instanceId); return true; } return false; }
renderer.domElement.addEventListener("pointerdown", e => { begin(); drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; });
addEventListener("pointermove", e => { if (!drag) return; orbit.yaw -= (e.clientX - drag.x) * 0.005; orbit.pitch = clampN(orbit.pitch + (e.clientY - drag.y) * 0.005, -1.2, 1.4); drag.x = e.clientX; drag.y = e.clientY; });
addEventListener("pointerup", e => { if (drag && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 4 && e.target === renderer.domElement) { const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1), camera); if (!pickRay(rc.ray.origin, rc.ray.direction)) select(-1); } drag = null; });
addEventListener("wheel", e => { orbit.dist = clampN(orbit.dist * (1 + Math.sign(e.deltaY) * 0.08), 0.3, 8); });
addEventListener("keydown", e => { if (!started) { begin(); return; } const m = { KeyC: "color", KeyN: "lab", KeyS: "surn", KeyF: "fraun", Escape: "clear" }; if (m[e.code]) press(m[e.code]); });
let AR_OK = false;
const VRB = document.getElementById("vr"), ARB = document.createElement("button"); ARB.style.cssText = "display:none;position:fixed;left:50%;transform:translateX(-50%);top:18px;z-index:5;padding:16px 28px;font:700 19px -apple-system,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.45);border:0;border-radius:10px;background:#2e5a7a;color:#fff;cursor:pointer"; document.body.appendChild(ARB);
async function enterXR(mode) { let s; try { s = await navigator.xr.requestSession(mode, { optionalFeatures: ["local-floor"] }); } catch (err) { begin(); return; } renderer.xr.setReferenceSpaceType("local-floor"); await renderer.xr.setSession(s);
  started = false; begin(); camera.position.set(0, 0, 0); scene.background = mode === "immersive-ar" ? null : BG; PANEL.me.visible = true; BARH.style.display = "none"; CARDH.style.display = "none"; XRSTART = true;
  s.addEventListener("end", () => { scene.background = BG; PANEL.me.visible = false; CARD3.m.visible = false; BARH.style.display = "flex"; placeTree(); }); }
let XRSTART = false;
if (navigator.xr) { navigator.xr.isSessionSupported("immersive-ar").then(ok => { if (ok) { AR_OK = true; ARB.textContent = "Mixed reality: the tree in your room"; ARB.style.display = "block"; ARB.onclick = e => { e.stopPropagation(); enterXR("immersive-ar"); }; } }).catch(() => {});
  navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (ok && VRB) { VRB.textContent = "VR instead"; VRB.style.display = "block"; VRB.onclick = () => enterXR("immersive-vr"); } }).catch(() => {}); }
const GRIPS = [0, 1].map(i => { const g = renderer.xr.getControllerGrip(i); rig.add(g); g.addEventListener("connected", e => { if (e.data.handedness === "left") { PANEL.me.position.set(0, 0.07, 0.05); PANEL.me.rotation.set(-1.0, 0, 0); g.add(PANEL.me); } }); return g; });
const CTRL = [0, 1].map(i => { const c = renderer.xr.getController(i); rig.add(c); c.addEventListener("connected", e => { c.userData.hand = e.data.handedness; c.userData.gp = e.data.gamepad; });
  c.addEventListener("selectstart", () => { if (c.userData.hand === "right" && HOVER) { press(HOVER); return; } _pm.identity().extractRotation(c.matrixWorld); const o = V3().setFromMatrixPosition(c.matrixWorld), d = V3(0, 0, -1).applyMatrix4(_pm); pickRay(o, d); });
  // squeeze the grip: take hold of the tree (it follows your hand, turning with it about the vertical)
  c.addEventListener("squeezestart", () => { c.updateMatrixWorld(); c.userData.hold = { inv: new THREE.Matrix4().copy(c.matrixWorld).invert().multiply(TREE.matrixWorld) }; });
  c.addEventListener("squeezeend", () => { c.userData.hold = null; });
  const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(0, 0, 0), V3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xffe9a8, depthTest: false })); ln.renderOrder = 70; ln.scale.z = 2; c.add(ln); c.userData.line = ln;
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe9a8, depthTest: false })); dot.renderOrder = 71; dot.visible = false; scene.add(dot); c.userData.dot = dot; return c; });
const _pm = new THREE.Matrix4(), _pr = new THREE.Raycaster(), _hm = new THREE.Matrix4(), _p = V3(), _q = new THREE.Quaternion(), _s = V3();
function xrInput(dt) { HOVER = null; for (const c of CTRL) { c.userData.dot.visible = false; c.userData.line.scale.z = 2; }
  const rc = CTRL.find(c => c.userData.hand === "right");
  if (rc) { _pm.identity().extractRotation(rc.matrixWorld); const o = V3().setFromMatrixPosition(rc.matrixWorld), d = V3(0, 0, -1).applyMatrix4(_pm); _pr.set(o, d); const hit = PANEL.me.parent ? _pr.intersectObject(PANEL.me, false)[0] : null;
    if (hit) { const x = hit.uv.x * 1024, y = (1 - hit.uv.y) * 420, b = PBTN.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h); HOVER = b ? b.id : null; rc.userData.line.scale.z = hit.distance; rc.userData.dot.visible = true; rc.userData.dot.position.copy(hit.point); } }
  for (const c of CTRL) { const H = c.userData.hold; if (H) { c.updateMatrixWorld(); _hm.copy(c.matrixWorld).multiply(H.inv); _hm.decompose(_p, _q, _s); TREE.position.copy(_p); const e = new THREE.Euler().setFromQuaternion(_q, "YXZ"); TREE.rotation.set(0, e.y, 0); }
    const gp = c.userData.gp; if (gp && c.userData.hand === "right") { const sy = gp.axes[3] ?? 0; if (Math.abs(sy) > 0.5) TREE.scale.multiplyScalar(Math.exp(-sy * dt * 0.8)); } } }

// ---------- each frame ----------
const clock = new THREE.Clock(); let lt = 0;
renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 0.1); lt += dt;
  if (renderer.xr.isPresenting) { if (XRSTART) { XRSTART = false; placeTree(); } xrInput(dt); drawPanel(); if (SEL >= 0 && CARD3.m.visible) placeCard(SEL); }
  else { const c = TREE.position; camera.position.set(c.x + Math.sin(orbit.yaw) * Math.cos(orbit.pitch) * orbit.dist, c.y + Math.sin(orbit.pitch) * orbit.dist, c.z + Math.cos(orbit.yaw) * Math.cos(orbit.pitch) * orbit.dist); camera.lookAt(c); }
  if (started && lt > 0.25) { lt = 0; updateLabels(); }
  renderer.render(scene, camera); });
