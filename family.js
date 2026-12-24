// family.js -- a family tree in 3D, in your room (mixed reality), drawn as a stack of family-line sheets (laid out by family_data/make_family.py).
// Each family line -- the people descended through their fathers from one surname -- has its own upright sheet, its name at the left. On a sheet,
// time runs left to right (each person at their birth year, a thin line to their death), every person named. Brothers and sisters hang together
// from one bar, under the line that comes down from their parents' marriage. A marriage is a gold double line between husband and wife, at the
// year they married: across to another sheet when they came from different families, which is what a tree on paper cannot do without crossing
// everything. Point at anyone for their card; their ancestors light up gold and their descendants blue. Built into family.html by build.py.
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 2)); renderer.setSize(innerWidth, innerHeight); renderer.xr.enabled = true; document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.02, 100), rig = new THREE.Group(); rig.add(camera); scene.add(rig);
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clampN = THREE.MathUtils.clamp;
const BG = new THREE.Color(0x15191e); scene.background = BG;
scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.6));

// ---------- the data and the scale ----------
const PE = FAMILY.people, FA = FAMILY.fams, N = PE.length, SH = FAMILY.sheets, NS = SH.length, MAXROW = Math.max(...FAMILY.rows);
const Y0 = Math.min(...PE.map(p => p.b)), Y1 = Math.max(...PE.map(p => p.d || p.b + 40)), YMID = (Y0 + Y1) / 2;
const KX = 0.016, ROWH = Math.min(0.034, 2.05 / MAXROW), TOP = 2.2;   // 1.6 cm a year; the rows fitted between your knees and above your head
let SPREAD = 0.42;   // metres between sheets
const X = yr => (yr - YMID) * KX, RY = r => TOP - r * ROWH, ZS = p => p.z * SPREAD, ZK = k => (k - (NS - 1) / 2) * SPREAD;
const pos = p => V3(X(p.b), RY(p.row), ZS(p));
// families: parents, spouses, children
const PAR = PE.map(() => []), KID = PE.map(() => []), SPO = PE.map(() => []);
FA.forEach((f, k) => { const par = [f.h, f.w].filter(v => v != null); for (const c of f.ch) { PAR[c].push(...par); for (const q of par) KID[q].push(c); } if (f.h != null && f.w != null) { SPO[f.h].push([f.w, k]); SPO[f.w].push([f.h, k]); } });
const marYear = f => f.m || (f.ch.length ? Math.min(...f.ch.map(c => PE[c].b)) - 1 : Math.max(...[f.h, f.w].filter(v => v != null).map(v => PE[v].b)) + 24);

// ---------- the tree ----------
const TREE = new THREE.Group(); scene.add(TREE);
let SHOW = Math.max(0, FAMILY.sheets.indexOf("Cozl"));   // -1: every family; otherwise one sheet
let SEL = -1, HI = null, DOTS = null;
const COL = { CZ: 0xe07a4e, US: 0x5a9ae8, "?": 0xa0a6ac, "": 0x9097a0 };
// the small family lines (married in, a few people) that share each big line's sheet, biggest first
const ALSO = SH.map((name, k) => { const n = {}; for (const p of PE) if (p.sh === k && p.ln !== name && !p.ln.startsWith("(")) n[p.ln] = (n[p.ln] || 0) + 1; return Object.keys(n).sort((a, b) => n[b] - n[a]); });
const GH = FAMILY.ghosts || [];   // a husband or wife from another family line, shown again on this sheet: {p, sh, row, f}
const shown = k => SHOW < 0 || SHOW === k;
let LINKED = new Set();   // in one-family view: the people elsewhere that this family's married copies point to
const off = i => !shown(PE[i].sh) && !LINKED.has(i);
const dim = i => (SHOW >= 0 && PE[i].sh !== SHOW) || (HI && i !== SEL && !HI.anc.has(i) && !HI.des.has(i) && !HI.near.has(i));
const STATIC = new THREE.Group(), NAMES = new THREE.Group(); TREE.add(STATIC, NAMES);
const LBL = [], GLBL = [];   // every person's name, and every married copy's, made once
let SELLBL = null;
function textSprite(t, h, col, bg) { const c = document.createElement("canvas"), g = c.getContext("2d"), F = "600 44px -apple-system,Helvetica,sans-serif"; g.font = F; const w = Math.ceil(g.measureText(t).width) + 20; c.width = w; c.height = 60;
  if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, 60, 12); g.fill(); } g.font = F; g.fillStyle = col; g.fillText(t, 10, 44);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false })); s.scale.set(h * w / 60, h, 1); s.renderOrder = 5; return s; }
const yrs = p => p.b + (p.be ? "?" : "") + (p.d ? "–" + p.d : "");
const nameText = p => p.n + "  " + yrs(p);
function nameLabel(t, col, bg = "rgba(21,25,30,0.88)") { const s = textSprite(t, ROWH * 0.86, col, bg); s.center.set(0, 0.5); return s; }
const gpos = g => V3(X(PE[g.p].b), RY(g.row), ZK(g.sh));
const lineSet = (P, C) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true })); };
function build() {
  STATIC.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); STATIC.clear();
  if (!LBL.length) { for (let i = 0; i < N; i++) { const s = nameLabel(nameText(PE[i]), "#e8edf1"); LBL.push(s); NAMES.add(s); }
    for (const g of GH) { const p = PE[g.p], s = nameLabel("married " + p.n + "  " + yrs(p) + "  (on the " + SH[p.sh] + " sheet)", "#f2c14e"); GLBL.push(s); NAMES.add(s); } }
  LINKED = new Set(GH.filter(g => g.sh === SHOW).map(g => g.p));
  // a faint panel for each sheet, the family's name at its top left, and a year ruler along the top of the sheet in view
  const xa = X(Y0 - 4), xb = X(Y1 + 4);
  for (let k = 0; k < NS; k++) { const z = ZK(k), h = FAMILY.rows[k] * ROWH + 0.06, on = shown(k), yc = TOP + 0.03 - h / 2;
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(xb - xa, h), new THREE.MeshBasicMaterial({ color: 0x8ab0d0, transparent: true, opacity: on ? 0.05 : 0.012, depthWrite: false, side: THREE.DoubleSide }));
    panel.position.set((xa + xb) / 2, yc, z); panel.visible = on || SHOW < 0; STATIC.add(panel);
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(panel.geometry), new THREE.LineBasicMaterial({ color: 0x8ab0d0, transparent: true, opacity: on ? 0.4 : SHOW < 0 ? 0.08 : 0.05 })); edge.position.copy(panel.position); STATIC.add(edge);
    const t = textSprite(SH[k] + " family", 0.07, on ? "#ffe9a8" : "#5a5a4c"); t.position.set(xa - 0.03, TOP - 0.02, z); t.center.set(1, 0.5); STATIC.add(t);
    if (ALSO[k].length && on) { const t2 = textSprite("also on this sheet: " + ALSO[k].slice(0, 6).join(", ") + (ALSO[k].length > 6 ? " …" : ""), 0.03, "#b8b098"); t2.position.set(xa - 0.03, TOP - 0.075, z); t2.center.set(1, 0.5); STATIC.add(t2); } }
  for (let k = 0; k < NS; k++) { if (SHOW < 0 ? k !== 0 : k !== SHOW) continue; const z = ZK(k), yB = TOP - FAMILY.rows[k] * ROWH - 0.03, P = [], G = [];
    for (const [yR, dir] of [[TOP + 0.06, 1], [yB - 0.03, -1]]) { P.push(xa, yR, z, xb, yR, z);
      for (let y = Math.ceil((Y0 - 4) / 10) * 10; y <= Y1 + 4; y += 10) { P.push(X(y), yR, z, X(y), yR - dir * (y % 50 ? 0.015 : 0.03), z); if (y % 50 === 0) { const t = textSprite(String(y), 0.06, "#ffe9a8"); t.position.set(X(y), yR + dir * 0.04, z); STATIC.add(t); } } }
    for (let y = Math.ceil((Y0 - 4) / 50) * 50; y <= Y1 + 4; y += 50) G.push(X(y), TOP + 0.03, z - 0.002, X(y), yB, z - 0.002);   // a faint line every 50 years down the sheet
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); STATIC.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffe9a8 })));
    const g2 = new THREE.BufferGeometry(); g2.setAttribute("position", new THREE.Float32BufferAttribute(G, 3)); STATIC.add(new THREE.LineSegments(g2, new THREE.LineBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.12 }))); }
  // people: a dot at the birth, a thin line through the life, and the name (always)
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(Math.min(0.006, ROWH * 0.28), 10, 6), new THREE.MeshBasicMaterial(), N + GH.length), lifeP = [], lifeC = [], c = new THREE.Color(), m4 = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < N; i++) { const p = PE[i], q = pos(p), d = dim(i), h = off(i); c.setHex(i === SEL ? 0xffffff : COL[p.c] ?? COL[""]).multiplyScalar(d ? 0.3 : 1); dots.setMatrixAt(i, h ? zero : m4.makeTranslation(q.x, q.y, q.z)); dots.setColorAt(i, c);
    if (!h) { const e = p.d ? X(p.d) : q.x + 0.2, lc = c.clone().multiplyScalar(0.45), f = p.d ? 1 : 0.1; lifeP.push(q.x, q.y, q.z, e, q.y, q.z); lifeC.push(lc.r, lc.g, lc.b, lc.r * f, lc.g * f, lc.b * f); }
    const s = LBL[i]; s.position.set(q.x + 0.011, q.y, q.z); s.visible = !h && !(SHOW >= 0 && LINKED.has(i) && !shown(p.sh)) && i !== SEL; s.material.opacity = d ? 0.3 : 1; }
  GH.forEach((g, j) => { const q = gpos(g), v = shown(g.sh), d = dim(g.p) && !(SHOW === g.sh && !HI); c.setHex(0xf2c14e).multiplyScalar(d ? 0.3 : 1); dots.setMatrixAt(N + j, v ? m4.makeTranslation(q.x, q.y, q.z) : zero); dots.setColorAt(N + j, c);
    GLBL[j].position.set(q.x + 0.011, q.y, q.z); GLBL[j].visible = v; GLBL[j].material.opacity = d ? 0.3 : 1; });
  DOTS = dots; STATIC.add(dots, lineSet(lifeP, lifeC));
  if (SELLBL) { NAMES.remove(SELLBL); SELLBL.material.map.dispose(); SELLBL.material.dispose(); SELLBL = null; }
  if (SEL >= 0) { SELLBL = nameLabel(nameText(PE[SEL]), "#ffffff", "rgba(50,90,130,0.95)"); SELLBL.position.copy(pos(PE[SEL])).add(V3(0.011, 0, 0)); SELLBL.renderOrder = 12; SELLBL.material.depthTest = false; NAMES.add(SELLBL); }
  // marriages: a gold double line at the year they married, between husband and wife (or the married copy) on each sheet;
  // descent: from the marriage to the bar the children hang from, and a stem to each child
  const mP = [], mC = [], dP = [], dC = [], gold = new THREE.Color(0xf2c14e), white = new THREE.Color(0xd8dde2);
  const seg = (P, C, a, b, col) => { P.push(a.x, a.y, a.z, b.x, b.y, b.z); C.push(col.r, col.g, col.b, col.r, col.g, col.b); };
  const dbl = (a, b, col) => { const o = V3(0.0025, 0, 0); seg(mP, mC, a.clone().add(o), b.clone().add(o), col); seg(mP, mC, a.clone().sub(o), b.clone().sub(o), col); };
  FA.forEach((f, k) => { const xm = X(marYear(f)), sp = [f.h, f.w].filter(v => v != null);
    // where each partner appears on each sheet: themselves, or their married copy
    const rowOn = (v, sh) => PE[v].sh === sh ? PE[v].row : GH.find(g => g.f === k && g.p === v && g.sh === sh)?.row;
    for (const v of sp) { const sh = PE[v].sh; if (!shown(sh)) continue; const o = sp.find(u => u !== v); if (o == null || (PE[o].sh === sh && v !== f.h)) continue;
      const r2 = rowOn(o, sh); if (r2 == null) continue; const a = V3(xm, RY(PE[v].row), ZK(sh)), b = V3(xm, RY(r2), ZK(sh)), hl = HI && (v === SEL || o === SEL || HI.anc.has(v) || HI.des.has(v));
      dbl(a, b, (hl ? new THREE.Color(0xffe08a) : gold).clone().multiplyScalar(dim(v) && dim(o) ? 0.25 : 1));
      for (const [u, y] of [[v, a.y], [o, b.y]]) { const xb2 = X(PE[u].b); if (Math.abs(xm - xb2) > 0.002) seg(mP, mC, V3(xm, y, ZK(sh)), V3(xb2, y, ZK(sh)), gold.clone().multiplyScalar(0.3)); } }
    if (!f.ch.length || !sp.length) return;
    const shc = PE[f.ch[0]].sh; if (!shown(shc)) return;
    const rs = sp.map(v => rowOn(v, shc)).filter(r => r != null); if (!rs.length) return;
    const zc = ZK(shc), hy = RY(Math.max(...rs)), xs = Math.min(xm + 0.03, Math.min(...f.ch.map(c => X(PE[c].b))) - 0.022), ys = f.ch.map(c => RY(PE[c].row));
    const dcol = white.clone().multiplyScalar(f.ch.every(dim) ? 0.2 : 0.75);
    seg(dP, dC, V3(xm, hy, zc), V3(xs, hy, zc), dcol); seg(dP, dC, V3(xs, Math.max(hy, ...ys), zc), V3(xs, Math.min(hy, ...ys), zc), dcol);
    for (const ch of f.ch) { const q = pos(PE[ch]); seg(dP, dC, V3(xs, q.y, q.z), q, dcol); } });
  // each married copy is the same person as on their own sheet: a faint gold thread between the two
  GH.forEach(g => { if (!shown(g.sh) && !shown(PE[g.p].sh)) return; if (SHOW >= 0 && SHOW !== g.sh) return; seg(mP, mC, gpos(g), pos(PE[g.p]), gold.clone().multiplyScalar(g.p === SEL ? 1 : 0.2)); });
  STATIC.add(lineSet(mP, mC), lineSet(dP, dC));
  // the chosen person's ancestors (gold) and descendants (blue), drawn over everything
  if (HI) { const P = [], C = [], up = new THREE.Color(0xffc84a), dn = new THREE.Color(0x5ad0ff);
    for (let i = 0; i < N; i++) for (const q of PAR[i]) if ((HI.anc.has(q) && (HI.anc.has(i) || i === SEL)) || (HI.des.has(i) && (HI.des.has(q) || q === SEL))) if (!off(i) && !off(q)) seg(P, C, pos(PE[q]), pos(PE[i]), HI.des.has(i) ? dn : up);
    const hl = lineSet(P, C); hl.material.depthTest = false; hl.renderOrder = 10; STATIC.add(hl); } }

// ---------- choosing someone ----------
function relatives(i) { const anc = new Set(), des = new Set(), near = new Set(), up = [i], dn = [i];
  while (up.length) { const k = up.pop(); for (const q of PAR[k]) if (!anc.has(q)) { anc.add(q); up.push(q); } }
  while (dn.length) { const k = dn.pop(); for (const q of KID[k]) if (!des.has(q)) { des.add(q); dn.push(q); } }
  for (const [s] of SPO[i]) near.add(s); for (const q of PAR[i]) for (const k of KID[q]) near.add(k); for (const k of des) for (const [s] of SPO[k]) near.add(s); return { anc, des, near }; }
function select(i) { SEL = i; HI = i >= 0 ? relatives(i) : null; build(); showCard(i); panelKey = ""; }
const life = p => `${p.bd || (p.b + (p.be ? " (estimated from relatives)" : ""))}${p.bp ? ", " + p.bp : ""}`;
function cardText(i) { if (i < 0) return null; const p = PE[i], nm = j => PE[j].n + " (" + PE[j].b + (PE[j].be ? "?" : "") + ")";
  const sib = [...new Set(PAR[i].flatMap(q => KID[q]))].filter(k => k !== i);
  const L = [p.n + (p.o ? ", " + p.o : ""), "Born: " + life(p), p.dead || p.d ? "Died: " + (p.dd || (p.d ?? "date not recorded")) + (p.dp ? ", " + p.dp : "") : "Death: not recorded", "Family line: " + p.ln];
  if (PAR[i].length) L.push("Parents: " + PAR[i].map(nm).join("; "));
  for (const [s, k] of SPO[i]) { const f = FA[k]; L.push("Married " + nm(s) + (f.md ? ", " + f.md : "") + (f.mp ? ", " + f.mp : "")); }
  if (sib.length) L.push("Brothers and sisters: " + sib.map(nm).join("; "));
  if (KID[i].length) L.push("Children: " + KID[i].map(nm).join("; "));
  if (p.be) L.push("? after a year: no date in the file; estimated from relatives");
  if (HI) L.push(`In this tree: ${HI.anc.size} ancestors (gold), ${HI.des.size} descendants (blue)`); return L; }
const CARDH = document.createElement("div"); CARDH.style.cssText = "position:fixed;right:14px;top:12px;z-index:3;width:min(440px,42vw);max-height:80vh;overflow:auto;background:rgba(10,20,28,.92);color:#e8eef2;font:14px/1.45 -apple-system,Helvetica,sans-serif;padding:12px 16px;border-radius:10px;display:none"; document.body.appendChild(CARDH);
const CARD3 = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 720; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.295), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, toneMapped: false })); m.renderOrder = 40; m.visible = false; scene.add(m); return { c, t, m }; })();
const wrapText = (g, text, x, y, maxW, lh, maxY) => { let line = ""; for (const w of text.split(" ")) { if (g.measureText(line + w).width > maxW) { g.fillText(line, x, y); line = ""; y += lh; if (y > maxY) return y; } line += w + " "; } g.fillText(line, x, y); return y + lh; };
function showCard(i) { const L = cardText(i); if (!L) { CARDH.style.display = "none"; CARD3.m.visible = false; return; }
  CARDH.innerHTML = "<b style='font-size:18px;color:#ffe9a8'>" + L[0] + "</b><br>" + L.slice(1).join("<br>"); CARDH.style.display = renderer.xr.isPresenting ? "none" : "block";
  const g = CARD3.c.getContext("2d"); g.clearRect(0, 0, 1024, 720); g.fillStyle = "rgba(10,20,28,.93)"; g.beginPath(); g.roundRect(0, 0, 1024, 720, 24); g.fill();
  g.fillStyle = "#ffe9a8"; g.font = "700 44px -apple-system,sans-serif"; g.fillText(L[0], 28, 60); g.fillStyle = "#e8eef2"; g.font = "27px -apple-system,sans-serif"; let y = 106; for (const s of L.slice(1)) { y = wrapText(g, s, 28, y, 968, 33, 700); if (y > 700) break; }
  CARD3.t.needsUpdate = true; if (renderer.xr.isPresenting) { CARD3.m.visible = true; placeCard(i); } }
function placeCard(i) { const q = TREE.localToWorld(pos(PE[i])), head = camera.getWorldPosition(V3()); CARD3.m.position.copy(q).lerp(head, 0.35).add(V3(0, 0.12, 0)); CARD3.m.lookAt(head); }

// ---------- the panel ----------
function buttons() { return [["show", SHOW < 0 ? "Showing: every family" : "Showing: the " + SH[SHOW] + " family", SHOW >= 0], ["nextf", "Next family ▶"], ["prevf", "◀ Previous family"], ["spread", "Sheets " + Math.round(SPREAD * 100) + " cm apart"],
  ["clear", "Clear choice"], ["big", "Bigger"], ["small", "Smaller"], ["reset", "Put it in front of me"]]; }
function press(id) { if (id === "show") SHOW = SHOW < 0 ? SH.indexOf("Cozl") : -1; else if (id === "nextf") SHOW = (SHOW + 1) % NS; else if (id === "prevf") SHOW = SHOW <= 0 ? NS - 1 : SHOW - 1;
  else if (id === "spread") SPREAD = { 0.42: 0.7, 0.7: 0.25, 0.25: 0.42 }[SPREAD] ?? 0.42; else if (id === "clear") { SEL = -1; HI = null; showCard(-1); }
  else if (id === "big") TREE.scale.multiplyScalar(1.25); else if (id === "small") TREE.scale.multiplyScalar(0.8); else if (id === "reset") placeTree();
  if (["show", "nextf", "prevf", "spread", "clear"].includes(id)) build(); panelKey = ""; drawBar(); }
const BARH = document.createElement("div"); BARH.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:2;background:rgba(10,24,36,.92);padding:7px 10px;display:none;flex-wrap:wrap;gap:6px 10px;align-items:center;font:13px -apple-system,sans-serif;color:#9ab"; document.body.appendChild(BARH);
function drawBar() { BARH.innerHTML = ""; for (const [id, lab, on] of buttons()) { const b = document.createElement("button"); b.textContent = lab; b.style.cssText = `font:600 13px -apple-system,sans-serif;padding:5px 9px;border:0;border-radius:7px;background:${on ? "#2e6a5a" : "#243846"};color:#e6f3f9;cursor:pointer`; b.onclick = e => { e.stopPropagation(); press(id); }; BARH.appendChild(b); }
  const k = document.createElement("span"); k.innerHTML = "<b style='color:#f2c14e'>═</b> married &nbsp; <b style='color:#f2c14e'>married …</b> a husband or wife from another family (a thread leads to their own sheet) &nbsp; <b style='color:#d8dde2'>┤</b> brothers and sisters hang from one bar &nbsp; dot: <b style='color:#e07a4e'>●</b> born in Bohemia / Europe <b style='color:#5a9ae8'>●</b> in America <b style='color:#9097a0'>●</b> not recorded &nbsp; ? = year estimated"; BARH.appendChild(k); }
const PANEL = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 440; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const me = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24 * 440 / 1024), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthTest: false })); me.renderOrder = 60; me.visible = false; return { c, t, me }; })();
let PBTN = [], HOVER = null, panelKey = "";
function drawPanel() { const key = [HOVER, SHOW, SPREAD, SEL].join(); if (key === panelKey) return; panelKey = key; const g = PANEL.c.getContext("2d"); g.clearRect(0, 0, 1024, 440); g.fillStyle = "rgba(10,24,36,.93)"; g.beginPath(); g.roundRect(0, 0, 1024, 440, 22); g.fill();
  PBTN = []; buttons().forEach(([id, lab, on], i) => { const w = 244, h = 70, x = 12 + (i % 4) * 251, y = 14 + Math.floor(i / 4) * 80; PBTN.push({ id, x, y, w, h }); g.fillStyle = HOVER === id ? "#3e5a6e" : on ? "#2e6a5a" : "#203442"; g.beginPath(); g.roundRect(x, y, w, h, 10); g.fill(); g.fillStyle = "#fff"; g.font = "600 24px -apple-system,sans-serif"; wrapText(g, lab, x + 10, y + 30, w - 16, 26, y + h); });
  g.fillStyle = "#cfdbe3"; g.font = "23px -apple-system,sans-serif"; wrapText(g, "Each sheet is one family line. Gold double line: married. A gold 'married' name is a husband or wife from another family; a thread leads to them on their own sheet. Brothers and sisters hang from one white bar under their parents' marriage. Point and pull the trigger: someone's card. Squeeze a grip to move or turn the tree; right stick: bigger / smaller.", 16, 205, 990, 29, 430); PANEL.t.needsUpdate = true; }

// ---------- placing it, and the controls ----------
function placeTree() { if (renderer.xr.isPresenting) { const head = camera.getWorldPosition(V3()), f = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize();
    TREE.position.copy(head).addScaledVector(f, 1.2 + (NS - 1) / 2 * SPREAD).setY(0); TREE.rotation.set(0, Math.atan2(-f.x, -f.z), 0); TREE.scale.setScalar(1); }
  else { TREE.position.set(0, 0, 0); TREE.rotation.set(0, 0, 0); TREE.scale.setScalar(1); } }
let started = false, orbit = { yaw: 0, pitch: 0.05, dist: 4.4, ty: 1.3 }, drag = null;
function begin() { if (started) return; started = true; document.getElementById("intro")?.classList.add("gone"); BARH.style.display = renderer.xr.isPresenting ? "none" : "flex"; build(); placeTree(); drawBar(); }
document.getElementById("intro")?.addEventListener("click", () => { if (IS_HEADSET && AR_OK && !renderer.xr.isPresenting) enterXR("immersive-ar"); else begin(); });
const ray = new THREE.Raycaster();
function pickRay(o, d) { if (!DOTS) return false; ray.set(o, d); const hits = ray.intersectObject(DOTS, false); if (hits[0]) { const id = hits[0].instanceId; select(id < N ? id : GH[id - N].p); return true; }
  // or a name: the person whose label the ray passes through
  TREE.updateMatrixWorld(); let best = -1, bt = 1e9; const inv = TREE.matrixWorld.clone().invert(), lo = o.clone().applyMatrix4(inv), ld = d.clone().transformDirection(inv);
  const cand = [...LBL.map((s, i) => [s, i, pos(PE[i])]), ...GLBL.map((s, j) => [s, GH[j].p, gpos(GH[j])])];
  for (const [s, i, q] of cand) { if (!s.visible && i !== SEL) continue; if (Math.abs(ld.z) < 1e-6) continue; const t = (q.z - lo.z) / ld.z; if (t < 0 || t > bt) continue;
    const pnt = lo.clone().addScaledVector(ld, t), dx = pnt.x - q.x; if (dx > -0.01 && dx < s.scale.x + 0.011 && Math.abs(pnt.y - q.y) < ROWH * 0.5) { bt = t; best = i; } }
  if (best >= 0) { select(best); return true; } return false; }
renderer.domElement.addEventListener("pointerdown", e => { begin(); drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; });
addEventListener("pointermove", e => { if (!drag) return; orbit.yaw -= (e.clientX - drag.x) * 0.005; orbit.pitch = clampN(orbit.pitch + (e.clientY - drag.y) * 0.005, -1.2, 1.4); drag.x = e.clientX; drag.y = e.clientY; });
addEventListener("pointerup", e => { if (drag && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 4 && e.target === renderer.domElement) { const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1), camera); if (!pickRay(rc.ray.origin, rc.ray.direction) && SEL >= 0) select(-1); } drag = null; });
addEventListener("wheel", e => { orbit.dist = clampN(orbit.dist * (1 + Math.sign(e.deltaY) * 0.08), 0.3, 9); });
addEventListener("keydown", e => { if (!started) { begin(); return; } const m = { KeyF: "show", ArrowRight: "nextf", ArrowLeft: "prevf", KeyS: "spread", Escape: "clear" }; if (m[e.code]) { e.preventDefault(); press(m[e.code]); } if (e.code === "ArrowUp") orbit.ty += 0.1; if (e.code === "ArrowDown") orbit.ty -= 0.1; });
let AR_OK = false, XRSTART = false;
const VRB = document.getElementById("vr"), ARB = document.createElement("button"); ARB.style.cssText = "display:none;position:fixed;left:50%;transform:translateX(-50%);top:18px;z-index:5;padding:16px 28px;font:700 19px -apple-system,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.45);border:0;border-radius:10px;background:#2e5a7a;color:#fff;cursor:pointer"; document.body.appendChild(ARB);
async function enterXR(mode) { let s; try { s = await navigator.xr.requestSession(mode, { optionalFeatures: ["local-floor"] }); } catch (err) { begin(); return; } renderer.xr.setReferenceSpaceType("local-floor"); await renderer.xr.setSession(s);
  started = false; begin(); camera.position.set(0, 0, 0); scene.background = mode === "immersive-ar" ? null : BG; PANEL.me.visible = true; BARH.style.display = "none"; CARDH.style.display = "none"; ARB.style.display = "none"; XRSTART = true;
  s.addEventListener("end", () => { scene.background = BG; PANEL.me.visible = false; CARD3.m.visible = false; BARH.style.display = "flex"; if (AR_OK) ARB.style.display = "block"; placeTree(); }); }
if (navigator.xr) { navigator.xr.isSessionSupported("immersive-ar").then(ok => { if (ok) { AR_OK = true; ARB.textContent = "Mixed reality: the tree in your room"; ARB.style.display = "block"; ARB.onclick = e => { e.stopPropagation(); enterXR("immersive-ar"); }; } }).catch(() => {});
  navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (ok && VRB) { VRB.textContent = "VR instead"; VRB.style.display = "block"; VRB.onclick = () => enterXR("immersive-vr"); } }).catch(() => {}); }
[0, 1].forEach(i => { const g = renderer.xr.getControllerGrip(i); rig.add(g); g.addEventListener("connected", e => { if (e.data.handedness === "left") { PANEL.me.position.set(0, 0.07, 0.05); PANEL.me.rotation.set(-1.0, 0, 0); g.add(PANEL.me); } }); });
const _pm = new THREE.Matrix4(), _pr = new THREE.Raycaster(), _hm = new THREE.Matrix4(), _p = V3(), _q = new THREE.Quaternion(), _s = V3();
const CTRL = [0, 1].map(i => { const c = renderer.xr.getController(i); rig.add(c); c.addEventListener("connected", e => { c.userData.hand = e.data.handedness; c.userData.gp = e.data.gamepad; });
  c.addEventListener("selectstart", () => { if (c.userData.hand === "right" && HOVER) { press(HOVER); return; } _pm.identity().extractRotation(c.matrixWorld); pickRay(V3().setFromMatrixPosition(c.matrixWorld), V3(0, 0, -1).applyMatrix4(_pm)); });
  c.addEventListener("squeezestart", () => { c.updateMatrixWorld(); c.userData.hold = new THREE.Matrix4().copy(c.matrixWorld).invert().multiply(TREE.matrixWorld); });
  c.addEventListener("squeezeend", () => { c.userData.hold = null; });
  const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(0, 0, 0), V3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xffe9a8, depthTest: false })); ln.renderOrder = 70; ln.scale.z = 2.5; c.add(ln); c.userData.line = ln;
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe9a8, depthTest: false })); dot.renderOrder = 71; dot.visible = false; scene.add(dot); c.userData.dot = dot; return c; });
function xrInput(dt) { HOVER = null; for (const c of CTRL) { c.userData.dot.visible = false; c.userData.line.scale.z = 2.5; }
  const rc = CTRL.find(c => c.userData.hand === "right");
  if (rc) { _pm.identity().extractRotation(rc.matrixWorld); const o = V3().setFromMatrixPosition(rc.matrixWorld), d = V3(0, 0, -1).applyMatrix4(_pm); _pr.set(o, d); const hit = PANEL.me.parent ? _pr.intersectObject(PANEL.me, false)[0] : null;
    if (hit) { const x = hit.uv.x * 1024, y = (1 - hit.uv.y) * 440, b = PBTN.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h); HOVER = b ? b.id : null; rc.userData.line.scale.z = hit.distance; rc.userData.dot.visible = true; rc.userData.dot.position.copy(hit.point); } }
  for (const c of CTRL) { if (c.userData.hold) { c.updateMatrixWorld(); _hm.copy(c.matrixWorld).multiply(c.userData.hold); _hm.decompose(_p, _q, _s); TREE.position.copy(_p); const e = new THREE.Euler().setFromQuaternion(_q, "YXZ"); TREE.rotation.set(0, e.y, 0); }
    const gp = c.userData.gp; if (gp && c.userData.hand === "right") { const sy = gp.axes[3] ?? 0; if (Math.abs(sy) > 0.5) TREE.scale.multiplyScalar(Math.exp(-sy * dt * 0.8)); } } }
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 0.1);
  if (renderer.xr.isPresenting) { if (XRSTART) { XRSTART = false; placeTree(); } xrInput(dt); drawPanel(); if (SEL >= 0 && CARD3.m.visible) placeCard(SEL); }
  else { const c = V3(TREE.position.x, orbit.ty, TREE.position.z); camera.position.set(c.x + Math.sin(orbit.yaw) * Math.cos(orbit.pitch) * orbit.dist, c.y + Math.sin(orbit.pitch) * orbit.dist, c.z + Math.cos(orbit.yaw) * Math.cos(orbit.pitch) * orbit.dist); camera.lookAt(c); }
  renderer.render(scene, camera); });
