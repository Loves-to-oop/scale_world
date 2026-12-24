// fens_loop.js -- moving about, the interface, sound, and the frame loop for fens.html.

// ---------- places to jump to ----------
const GOTO = (() => { const mf = FENS.places["Must Farm"], dv = bearingVec(MAIN.houses[0].door);
  const at = (x, z, yawDeg, name) => ({ x, z, yaw: yawDeg * DEG, name });
  const look = (fx, fz, tx, tz) => Math.atan2(-(tx - fx), -(tz - fz)) / DEG;
  const fy = MAIN.x + dv.x * 22, fz = MAIN.z + dv.z * 22;
  return [at(fy, fz, look(fy, fz, MAIN.x, MAIN.z), "The farmstead"),
    at(CAUSE.A.x + CAUSE.dir.x * 140, CAUSE.A.z + CAUSE.dir.z * 140, look(0, 0, CAUSE.B.x, CAUSE.B.z), "On the Flag Fen alignment"),
    at(-CAUSE.dir.x * 12, -CAUSE.dir.z * 12, look(0, 0, CAUSE.dir.x, CAUSE.dir.z), "The Flag Fen platform"),
    at(CAUSE.A.x - CAUSE.dir.x * 15, CAUSE.A.z - CAUSE.dir.z * 15, look(0, 0, CAUSE.dir.x, CAUSE.dir.z), "Fengate, the west end"),
    at(mf[0], mf[1], 90, "The Must Farm channel"),
    at(FENS.places.Eye[0], FENS.places.Eye[1], 180, "Eye island"),
    at(FENS.places.Whittlesey[0], FENS.places.Whittlesey[1], -60, "Whittlesey island")]; })();

// ---------- you ----------
const ME = { x: GOTO[0].x, z: GOTO[0].z, y: 0, yaw: GOTO[0].yaw, pitch: -0.05, fast: false, alt: 80, inBoat: false };
let started = false, KEYS = {};
function gotoPlace(k) { const g = GOTO[k]; ME.x = g.x; ME.z = g.z; ME.yaw = g.yaw; ME.pitch = -0.05; ME.fast = false; rig.rotation.y = renderer.xr.isPresenting ? g.yaw : 0; place = ""; drawDock(); }
function blocked(x, z) { for (const F of FARMS) { if (Math.abs(x - F.x) > 40 || Math.abs(z - F.z) > 40) continue;
    for (const h of F.houses) { const dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz); if (Math.abs(d - h.r) < 0.35) { const a = Math.atan2(dx, dz), da = doorAngle(h.door); let diff = Math.atan2(Math.sin(a - da), Math.cos(a - da)); if (Math.abs(diff) > 0.65 / h.r) return true; } } }
  return false; }
function moveMe(fwd, side, dt, speed) { const s = Math.sin(ME.yaw), c = Math.cos(ME.yaw), dx = (-s * fwd + c * side) * speed * dt, dz = (-c * fwd - s * side) * speed * dt;
  if (ME.fast) { ME.x += dx; ME.z += dz; } else { if (!blocked(ME.x + dx, ME.z)) ME.x += dx; if (!blocked(ME.x, ME.z + dz)) ME.z += dz; }
  ME.x = clampN(ME.x, XMIN + 20, XMAX - 20); ME.z = clampN(ME.z, ZMIN + 20, ZMAX - 20); }

// ---------- interface ----------
const css = document.createElement("style"); css.textContent = `
#hud{position:fixed;left:16px;top:14px;z-index:5;color:#f4f1ea;font:600 13px system-ui,sans-serif;text-shadow:0 1px 3px rgba(0,0,0,.6);display:none;letter-spacing:.02em}
#hud .pl{font:600 20px system-ui,sans-serif;margin-top:2px} #hud .sub{font-weight:500;opacity:.85}
#map{position:fixed;right:14px;top:14px;z-index:5;width:210px;height:210px;border-radius:12px;box-shadow:0 4px 18px rgba(0,0,0,.35);display:none;cursor:pointer}
#card{position:fixed;right:14px;top:236px;z-index:5;max-width:min(390px,40vw);background:rgba(18,20,16,.7);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);color:#f3f1ea;font:14px/1.55 system-ui,sans-serif;padding:15px 17px;border-radius:14px;display:none}
#card b{display:block;font:600 18px system-ui,sans-serif} #card .x{margin-top:6px}
.tg{display:inline-block;margin-top:6px;font:600 10px system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;padding:2px 8px;border-radius:99px} .tg.found{background:rgba(111,190,140,.25);color:#b3ecc6} .tg.inferred{background:rgba(242,178,74,.25);color:#f8d596} .tg.invented{background:rgba(230,110,100,.27);color:#ffb9ae} .tg.generated{background:rgba(150,170,220,.25);color:#c9d6f7}
#dock{position:fixed;left:0;right:0;bottom:0;z-index:5;display:none;gap:8px;align-items:center;flex-wrap:wrap;padding:30px 16px 12px;color:#f3f1ea;font:13px system-ui,sans-serif;background:linear-gradient(to top,rgba(10,12,8,.72),rgba(10,12,8,0))}
#dock button{border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.08);color:#f3f1ea;font:500 12.5px system-ui,sans-serif;padding:6px 12px;border-radius:99px;cursor:pointer} #dock button.on{background:#f3f1ea;color:#171a12;border-color:#f3f1ea}
#dock .lab{color:#cdd3c4} #dock input{width:120px;vertical-align:middle} #dock .sep{width:1px;height:22px;background:rgba(255,255,255,.25);margin:0 4px}`;
document.head.appendChild(css);
const HUD = Object.assign(document.createElement("div"), { id: "hud" }), MAPC = Object.assign(document.createElement("canvas"), { id: "map", width: 420, height: 420 }), CARD = Object.assign(document.createElement("div"), { id: "card" }), DOCK = Object.assign(document.createElement("div"), { id: "dock" });
document.body.append(HUD, MAPC, CARD, DOCK);
let cardInfo = null, place = "";
function showCard(I) { cardInfo = I; panelKey = ""; if (!I) { CARD.style.display = "none"; return; } CARD.innerHTML = `<b>${I.t}</b><span class="tg ${I.s}">${STAT[I.s]}</span><div class="x">${I.x}</div>`; CARD.style.display = renderer.xr.isPresenting ? "none" : "block"; }
const hhmm = h => `${Math.floor(h)}:${String(Math.floor((h % 1) * 60)).padStart(2, "0")}`;
function drawDock() { DOCK.innerHTML = GOTO.map((g, i) => `<button data-g="${i}">${i + 1} ${g.name}</button>`).join("") +
  `<span class="sep"></span><button data-f class="${ME.fast ? "on" : ""}">F Fast travel (fly)</button><span class="lab">Time</span><input id="tod" type="range" min="4.5" max="21.5" step="0.25" value="${HOUR}"><span class="lab" id="todl">${hhmm(HOUR)}</span>`;
  DOCK.querySelectorAll("button[data-g]").forEach(b => b.onclick = e => { e.stopPropagation(); gotoPlace(+b.dataset.g); });
  DOCK.querySelector("button[data-f]").onclick = e => { e.stopPropagation(); toggleFast(); };
  const t = DOCK.querySelector("#tod"); t.oninput = () => { setSun(+t.value); DOCK.querySelector("#todl").textContent = hhmm(HOUR); }; t.onpointerdown = e => e.stopPropagation(); }
function toggleFast() { ME.fast = !ME.fast; if (ME.fast) ME.alt = 80; drawDock(); panelKey = ""; }
function placeName() { const c = clsAt(ME.x, ME.z); for (const F of FARMS) if (Math.hypot(ME.x - F.x, ME.z - F.z) < 60) return F.main ? "The farmstead by the Must Farm channel" : "A farmstead on the fen edge";
  const t = V3(ME.x, 0, ME.z).sub(CAUSE.A), along = t.dot(CAUSE.dir), off = Math.abs(t.dot(CAUSE.nrm)); if (along > -5 && along < CAUSE.L + 5 && off < 8) return "On the Flag Fen alignment"; if (Math.hypot(ME.x, ME.z) < 40) return "The Flag Fen platform";
  for (const [k, v] of Object.entries(FENS.places)) if (Math.hypot(ME.x - v[0], ME.z - v[1]) < 500 && /Eye|Whittlesey|Thorney/.test(k)) return k + " island";
  if (riverInfo(ME.x, ME.z).d < 25) return "On the river"; return c === 1 ? "Reed fen" : c === 2 ? "A mere" : WOOD.at(ME.x, ME.z) > 0.5 ? (WOOD.kind(ME.x, ME.z) === "carr" ? "Alder and willow carr" : "Oak woodland") : "Open grassland"; }
function drawHUD() { const p = placeName(); if (p === place && HUD.dataset.h === String(Math.floor(HOUR * 4))) return; place = p; HUD.dataset.h = String(Math.floor(HOUR * 4));
  HUD.innerHTML = `Bronze Age Britain, c. 900 BC<div class="pl">${p}</div><div class="sub">Summer, ${hhmm(HOUR)}${ME.fast ? " · fast travel" : ME.inBoat ? " · in a logboat" : ""}</div>`; panelKey = ""; }
// the map: ground, fen, water, farms, the alignment, you
const MAPBASE = (() => { const c = document.createElement("canvas"); c.width = c.height = G.n; const g = c.getContext("2d"), im = g.createImageData(G.n, G.n);
  for (let j = 0; j < G.n; j++) for (let i = 0; i < G.n; i++) { const h = cellH(i, j), k = cellC(i, j), o = (j * G.n + i) * 4; let r, gg, b;
    if (k === 3 || h < WATER_Y - 0.2) { r = 70; gg = 95; b = 110; } else if (k === 1) { r = 150; gg = 150; b = 100; } else { const t = clampN(h / 30, 0, 1); r = 120 + t * 90; gg = 140 + t * 70; b = 80 + t * 50; }
    im.data.set([r, gg, b, 255], o); }
  g.putImageData(im, 0, 0); return c; })();
function drawMap() { const g = MAPC.getContext("2d"), S = MAPC.width, k = S / (G.n * G.dx), X = x => (x - XMIN) * k, Z = z => (z - ZMIN) * k;
  g.imageSmoothingEnabled = true; g.drawImage(MAPBASE, 0, 0, S, S);
  g.strokeStyle = "#2c3a40"; g.lineWidth = 2.5; g.beginPath(); FENS.river.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.stroke();
  g.strokeStyle = "#5a3f22"; g.lineWidth = 3; g.beginPath(); g.moveTo(X(CAUSE.A.x), Z(CAUSE.A.z)); g.lineTo(X(CAUSE.B.x), Z(CAUSE.B.z)); g.stroke();
  for (const F of FARMS) { g.fillStyle = F.main ? "#7a2e1c" : "#9a5a3c"; g.beginPath(); g.arc(X(F.x), Z(F.z), F.main ? 5 : 3.5, 0, TAU); g.fill(); }
  g.save(); g.translate(X(ME.x), Z(ME.z)); g.rotate(-ME.yaw); g.fillStyle = "#fff"; g.strokeStyle = "#000"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 7); g.lineTo(0, 3); g.lineTo(-6, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
  g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(0, S - 26, S, 26); g.fillStyle = "#fff"; g.font = "600 15px system-ui"; g.fillText("N ↑   20 km square, 900 BC", 10, S - 8); }
MAPC.onclick = e => { e.stopPropagation(); const r = MAPC.getBoundingClientRect(), x = XMIN + (e.clientX - r.left) / r.width * G.n * G.dx, z = ZMIN + (e.clientY - r.top) / r.height * G.n * G.dx; ME.x = x; ME.z = z; };
function begin() { if (started) return; started = true; document.getElementById("intro")?.classList.add("gone"); if (!renderer.xr.isPresenting) { HUD.style.display = "block"; MAPC.style.display = "block"; DOCK.style.display = "flex"; } drawDock(); startAudio(); }
document.getElementById("intro")?.addEventListener("click", begin);
// desktop: drag to look, WASD to walk, Shift to run, F fast travel (Q/E height), 1-7 places, click a thing to read about it
let drag = null;
renderer.domElement.addEventListener("pointerdown", e => { begin(); drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; });
addEventListener("pointermove", e => { if (!drag) return; ME.yaw += (e.clientX - drag.x) * 0.004; ME.pitch = clampN(ME.pitch - (e.clientY - drag.y) * 0.004, -1.4, 1.4); drag.x = e.clientX; drag.y = e.clientY; });
addEventListener("pointerup", e => { if (drag && Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) < 5) { const v = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1), r = new THREE.Raycaster(); r.setFromCamera(v, camera); showCard(pick(r.ray.origin, r.ray.direction)); } drag = null; });
addEventListener("keydown", e => { KEYS[e.code] = true; if (/^Digit[1-7]$/.test(e.code)) { begin(); gotoPlace(+e.code.slice(5) - 1); } if (e.code === "KeyF") { begin(); toggleFast(); } if (e.code === "Escape") showCard(null); });
addEventListener("keyup", e => { KEYS[e.code] = false; });
function pick(o, d) { let best = null, bd = 1e9; const q = V3();
  for (const I of INFO) { q.copy(I.p).sub(o); const t = q.dot(d); if (t < 0 || t > 600) continue; const miss = q.addScaledVector(d, -t).length(); if (miss < I.r && t < bd) { bd = t; best = I; } }
  if (PEOPLE_READY) for (const p of PEOPLE) { if (!p.body.visible) continue; q.set(p.x, groundH(p.x, p.z) + 1.0, p.z).sub(o); const t = q.dot(d); if (t < 0 || t > 60) continue; if (q.addScaledVector(d, -t).length() < 0.6 && t < bd) { bd = t; best = personInfo(p); } }
  if (ANIMALS_INFO) { const a = ANIMALS_INFO(o, d, bd); if (a) best = a; }
  return best; }

// ---------- VR: left stick walks, right stick turns, right grip is fast, trigger reads; a panel on the left wrist ----------
const PANEL = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 1024; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthTest: false, fog: false })); m.renderOrder = 99; m.visible = false; return { c, t, m }; })();
let PBTN = [], HOVER = null, panelKey = "";
function wrapT(g, text, x, y, w, lh, maxY = 1e9) { let line = ""; for (const wd of String(text).replace(/<[^>]+>/g, "").split(" ")) { if (line && g.measureText(line + wd).width > w) { if (y > maxY) return y; g.fillText(line, x, y); line = ""; y += lh; } line += wd + " "; } g.fillText(line, x, y); return y + lh; }
function drawPanel() { const key = [place, HOVER, ME.fast, Math.floor(HOUR * 4), cardInfo && cardInfo.t].join(); if (key === panelKey) return; panelKey = key; const g = PANEL.c.getContext("2d");
  g.clearRect(0, 0, 1024, 1024); g.fillStyle = "rgba(16,18,14,.9)"; g.beginPath(); g.roundRect(0, 0, 1024, 1024, 40); g.fill();
  g.fillStyle = "#f2b24a"; g.font = "600 26px system-ui"; g.fillText("BRONZE AGE BRITAIN, c. 900 BC · " + hhmm(HOUR), 32, 52); g.fillStyle = "#fff"; g.font = "600 40px system-ui"; g.fillText(place, 32, 104);
  PBTN = []; GOTO.forEach((p, i) => { const x = 32 + (i % 2) * 486, y = 136 + Math.floor(i / 2) * 74; PBTN.push({ id: "g" + i, x, y, w: 470, h: 62 }); });
  PBTN.push({ id: "fast", x: 518, y: 136 + 3 * 74, w: 470, h: 62 }); PBTN.push({ id: "time", x: 32, y: 136 + 4 * 74, w: 470, h: 62 }); PBTN.push({ id: "time-", x: 518, y: 136 + 4 * 74, w: 470, h: 62 });
  const labels = { fast: ME.fast ? "Fast travel: ON" : "Fast travel: off", time: "Later in the day  +1 h", "time-": "Earlier  −1 h" };
  for (const b of PBTN) { const on = (b.id === "fast" && ME.fast); g.fillStyle = HOVER === b.id ? "#f2b24a" : on ? "#e8e2d2" : "rgba(255,255,255,.12)"; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 14); g.fill();
    g.fillStyle = HOVER === b.id || on ? "#15180f" : "#f3f1ea"; g.font = "500 28px system-ui"; g.fillText(b.id[0] === "g" ? (+b.id.slice(1) + 1) + "  " + GOTO[+b.id.slice(1)].name : labels[b.id], b.x + 18, b.y + 41); }
  let y = 136 + 5 * 74 + 30; if (cardInfo) { g.fillStyle = "#fff"; g.font = "600 34px system-ui"; y = wrapT(g, cardInfo.t, 32, y, 960, 40); g.fillStyle = { found: "#a9e6bf", inferred: "#f6d08e", invented: "#ffb4aa", generated: "#c9d6f7" }[cardInfo.s]; g.font = "600 22px system-ui"; g.fillText(STAT[cardInfo.s].toUpperCase(), 32, y + 2); y += 40;
    g.fillStyle = "#dfe3d8"; g.font = "24px system-ui"; wrapT(g, cardInfo.x, 32, y, 960, 31, 990); }
  else { g.fillStyle = "#c4cabb"; g.font = "26px system-ui"; wrapT(g, "Point the right controller at a house, a person, a field, the posts or the water and pull the trigger to read about it. Left stick: walk. Right stick: turn. Hold the right grip to go fast.", 32, y, 960, 34); }
  PANEL.t.needsUpdate = true; }
function press(id) { if (id[0] === "g") gotoPlace(+id.slice(1)); else if (id === "fast") toggleFast(); else if (id === "time") setSun(Math.min(21.5, HOUR + 1)); else if (id === "time-") setSun(Math.max(4.5, HOUR - 1)); panelKey = ""; }
const CTRL = [0, 1].map(i => { const c = renderer.xr.getController(i); rig.add(c); c.addEventListener("connected", e => { c.userData.hand = e.data.handedness; c.userData.gp = e.data.gamepad; });
  c.addEventListener("selectstart", () => { if (c.userData.hand === "right" && HOVER) { press(HOVER); return; } const p = c.getWorldPosition(V3()), d = V3(0, 0, -1).applyQuaternion(c.getWorldQuaternion(new THREE.Quaternion())); showCard(pick(p, d)); });
  const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(), V3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xf2b24a, depthTest: false, toneMapped: false, fog: false })); ln.scale.z = 6; ln.renderOrder = 100; c.add(ln); c.userData.ln = ln; return c; });
const CURSOR = new THREE.Mesh(new THREE.CircleGeometry(0.005, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, toneMapped: false, fog: false })); CURSOR.renderOrder = 101; CURSOR.visible = false; scene.add(CURSOR);
[0, 1].forEach(i => { const g = renderer.xr.getControllerGrip(i); rig.add(g); g.addEventListener("connected", e => { if (e.data.handedness === "left") { PANEL.m.position.set(0, 0.08, 0.04); PANEL.m.rotation.set(-1.0, 0, 0); g.add(PANEL.m); } }); });
let snapReady = true;
function xrInput(dt) { HOVER = null; const rc = CTRL.find(c => c.userData.hand === "right");
  if (rc && PANEL.m.parent) { const o = rc.getWorldPosition(V3()), d = V3(0, 0, -1).applyQuaternion(rc.getWorldQuaternion(new THREE.Quaternion())), h = new THREE.Raycaster(o, d).intersectObject(PANEL.m)[0];
    if (h) { const x = h.uv.x * 1024, y = (1 - h.uv.y) * 1024, b = PBTN.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h); HOVER = b ? b.id : null; CURSOR.position.copy(h.point); PANEL.m.getWorldQuaternion(CURSOR.quaternion); }
    rc.userData.ln.scale.z = h ? h.distance : 6; CURSOR.visible = !!h; } else CURSOR.visible = false;
  let mx = 0, my = 0, tx = 0, grip = false; for (const c of CTRL) { const gp = c.userData.gp; if (!gp) continue; if (c.userData.hand === "left") { mx = gp.axes[2] || 0; my = gp.axes[3] || 0; } else { tx = gp.axes[2] || 0; grip = !!(gp.buttons[1] && gp.buttons[1].pressed); } }
  if (Math.abs(tx) > 0.6) { if (snapReady) { rig.rotation.y -= Math.sign(tx) * 30 * DEG; snapReady = false; } } else snapReady = true;
  if (Math.abs(mx) > 0.15 || Math.abs(my) > 0.15) { const q = camera.getWorldQuaternion(new THREE.Quaternion()), f = V3(0, 0, -1).applyQuaternion(q), r = V3(1, 0, 0).applyQuaternion(q); f.y = 0; r.y = 0; f.normalize(); r.normalize();
    const sp = (ME.fast || grip ? 25 : 1.6) * dt; const nx = ME.x + (f.x * -my + r.x * mx) * sp, nz = ME.z + (f.z * -my + r.z * mx) * sp; if (ME.fast || !blocked(nx, nz)) { ME.x = nx; ME.z = nz; } } }
async function enterVR() { let s; try { s = await navigator.xr.requestSession("immersive-vr", { optionalFeatures: ["local-floor"] }); } catch (err) { alert("The headset would not start VR: " + (err.message || err)); return; }
  renderer.xr.setReferenceSpaceType("local-floor"); await renderer.xr.setSession(s); begin(); HUD.style.display = MAPC.style.display = DOCK.style.display = CARD.style.display = "none"; PANEL.m.visible = true; camera.position.set(0, 0, 0); rig.rotation.set(0, ME.yaw, 0); ME.fast = false; panelKey = "";
  s.addEventListener("end", () => { PANEL.m.visible = false; HUD.style.display = MAPC.style.display = "block"; DOCK.style.display = "flex"; camera.position.set(0, 1.6, 0); camera.rotation.set(0, 0, 0); rig.rotation.set(0, 0, 0); }); }
const VRB = document.getElementById("vr");
if (navigator.xr) navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (ok && VRB) { VRB.textContent = "Enter VR"; VRB.style.display = "block"; VRB.onclick = e => { e.stopPropagation(); enterVR(); }; } }).catch(() => {});

// ---------- sound: real recordings (credits on the start card) ----------
let AC = null; const SB = {}, LOOPS = [];
async function startAudio() { if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  for (const [k, url] of Object.entries(BRZ_SOUNDS)) { try { SB[k] = await AC.decodeAudioData(await (await fetch(url)).arrayBuffer()); } catch (e) { } }
  const loop = (k, vol, pos, ref = 8) => { if (!SB[k]) return; const s = AC.createBufferSource(); s.buffer = SB[k]; s.loop = true; const g = AC.createGain(); g.gain.value = vol; let node = g;
    if (pos) { const p = AC.createPanner(); p.panningModel = "HRTF"; p.distanceModel = "inverse"; p.refDistance = ref; p.rolloffFactor = 1.2; p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; g.connect(p); node = p; }
    node.connect(AC.destination); s.connect(g); s.start(0, Math.random() * SB[k].duration); LOOPS.push({ k, g, vol }); return g; };
  loop("wind", 0.35); const m = V3(MAIN.x, rawH(MAIN.x, MAIN.z) + 1.5, MAIN.z); loop("voices", 0.5, m, 6); loop("fire", 0.6, V3(MAIN.fire.x, m.y - 1, MAIN.fire.z), 3);
  for (const F of FARMS) if (!F.main) loop("voices", 0.3, V3(F.x, rawH(F.x, F.z) + 1.5, F.z), 5);
  loop("sheep", 0.45, V3(MAIN.paddock.x, rawH(MAIN.paddock.x, MAIN.paddock.z) + 0.5, MAIN.paddock.z), 5); const pa = FIELDS.find(f => f.farm === MAIN && f.crop === "fallow"); if (pa) loop("cattle", 0.4, V3(pa.x, rawH(pa.x, pa.z) + 1, pa.z), 8); }
let birdT = 3;
function audioStep(dt) { if (!AC) return; const L = AC.listener, q = camera.getWorldQuaternion(new THREE.Quaternion()), f = V3(0, 0, -1).applyQuaternion(q), u = V3(0, 1, 0).applyQuaternion(q), p = camera.getWorldPosition(V3());
  if (L.positionX) { L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z; L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = u.x; L.upY.value = u.y; L.upZ.value = u.z; }
  if ((birdT -= dt) > 0) return; birdT = 4 + Math.random() * 9; const wet = wetAt(ME.x, ME.z) > 0.3, night = HOUR < 5 || HOUR > 21;
  const pool = night ? ["bittern"] : wet ? ["bittern", "curlew", "curlew", "lapwing", "cuckoo", "wren"] : WOOD.at(ME.x, ME.z) > 0.5 ? ["wren", "cuckoo", "rooks"] : ["skylark", "skylark", "lapwing", "curlew", "cuckoo", "rooks"];
  const k = pool[Math.floor(Math.random() * pool.length)]; if (!SB[k]) return; const a = Math.random() * TAU, d = 30 + Math.random() * 120;
  const s = AC.createBufferSource(); s.buffer = SB[k]; const g = AC.createGain(); g.gain.value = 0.5; const pn = AC.createPanner(); pn.panningModel = "HRTF"; pn.refDistance = 25; pn.positionX.value = p.x + Math.cos(a) * d; pn.positionY.value = p.y + (k === "skylark" ? 30 : 2); pn.positionZ.value = p.z + Math.sin(a) * d;
  s.connect(g); g.connect(pn); pn.connect(AC.destination); s.start(); }

// ---------- smoke from the house roofs ----------
const SMOKE = (() => { const tex = canvasTex(64, 64, (g, w, h) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 30); r.addColorStop(0, "rgba(200,200,200,.55)"); r.addColorStop(1, "rgba(200,200,200,0)"); g.fillStyle = r; g.fillRect(0, 0, w, h); });
  const list = []; for (const F of FARMS) for (const h of F.houses) for (let k = 0; k < 6; k++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color: 0xbfbcb4 })); s.userData = { h, t: k / 6 }; scene.add(s); list.push(s); }
  return list; })();
function stepSmoke(dt) { for (const s of SMOKE) { const h = s.userData.h; if (Math.abs(h.x - ME.x) > 500 || Math.abs(h.z - ME.z) > 500) { s.visible = false; continue; } s.visible = true; const u = (s.userData.t = (s.userData.t + dt / 14) % 1);
  s.position.set(h.x + u * 4 + Math.sin(u * 9 + h.x) * 0.4, h.y + h.g.userData.wallH + h.g.userData.roofH - 0.3 + u * 9, h.z + u * 1.5); s.scale.setScalar(1 + u * 5); s.material.opacity = (1 - u) * 0.5 * Math.min(1, u * 6); } }

// ---------- each frame ----------
const clock = new THREE.Clock(); let mapT = 0, hudT = 0, firstFrame = true;
loadPeople(); loadAnimals();
renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 0.05), vr = renderer.xr.isPresenting; WATER_T.value += dt;
  if (vr) xrInput(dt);
  else if (started) { const f = (KEYS.KeyW || KEYS.ArrowUp ? 1 : 0) - (KEYS.KeyS || KEYS.ArrowDown ? 1 : 0), s = (KEYS.KeyD ? 1 : 0) - (KEYS.KeyA ? 1 : 0); if (KEYS.ArrowLeft) ME.yaw += dt * 1.5; if (KEYS.ArrowRight) ME.yaw -= dt * 1.5;
    if (f || s) moveMe(f, s, dt, ME.fast ? 90 : KEYS.ShiftLeft || KEYS.ShiftRight ? 5 : 1.5); if (ME.fast) { if (KEYS.KeyE) ME.alt = Math.min(1500, ME.alt + 60 * dt); if (KEYS.KeyQ) ME.alt = Math.max(6, ME.alt - 60 * dt); } }
  const gy = groundH(ME.x, ME.z), wy = waterAt(ME.x, ME.z); ME.inBoat = !ME.fast && wy - gy > 0.55;
  const footY = ME.fast ? gy + ME.alt : ME.inBoat ? wy + 0.15 : gy; ME.y = firstFrame ? footY : lerpN(ME.y, footY, 1 - Math.exp(-dt * 10)); firstFrame = false;
  rig.position.set(ME.x, ME.y - (ME.inBoat && !vr ? 0.5 : 0), ME.z);
  if (!vr) { camera.rotation.set(ME.pitch, ME.yaw, 0, "YXZ"); }
  MY_BOAT.visible = ME.inBoat; if (ME.inBoat) { MY_BOAT.position.set(ME.x, wy - 0.12, ME.z); const yaw = vr ? camera.getWorldDirection(V3()).setY(0) : null; MY_BOAT.rotation.y = vr ? Math.atan2(-yaw.z, yaw.x) : ME.yaw + Math.PI / 2; }
  camPos.set(ME.x, ME.y, ME.z); updateChunks(ME.x, ME.z);
  SUN.position.set(ME.x + SUN.userData.dir.x * 150, ME.y + SUN.userData.dir.y * 150, ME.z + SUN.userData.dir.z * 150); SUN.target.position.set(ME.x, ME.y, ME.z);
  SKY.position.set(ME.x, 0, ME.z);
  stepPeople(dt); if (typeof stepAnimals === "function") stepAnimals(dt); stepSmoke(dt); audioStep(dt);
  if ((hudT -= dt) < 0) { hudT = 0.5; drawHUD(); lodStep(); } if (!vr && started && (mapT -= dt) < 0) { mapT = 0.2; drawMap(); } if (vr) drawPanel();
  renderer.render(scene, camera); });
