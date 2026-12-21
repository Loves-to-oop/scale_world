// ---------- you ----------
const START = { x: AC.x + 3.5, z: AC.z + 23, lx: AC.x - 1, lz: AC.z + 10 };   // on the plaza, facing the temple's facade
const P_ = { x: START.x, z: START.z, y: AC_FY }; let yaw = Math.atan2(-(START.lx - START.x), -(START.lz - START.z)), pitch = 0.1, started = false, vrYaw = 0;
const keys = {}, POINTER = { on: true };
// can you step there? not into a wall, not over the edge of the ramp, not into deep water
function blocked(x, z, y) { if (wallBlocks(x, z) && y < 40) return true; if (acTop(x, z) > y + 0.65) return true; if (solidTop(x, z) > y + 0.65) return true; if (terrainH(x, z) < -0.85 && standH(x, z, y) < -0.85) return true; return false; }
function teleport(x, z, lx, lz, y) { P_.x = x; P_.z = z; P_.y = y ?? standH(x, z, terrainH(x, z) + 0.5); yaw = Math.atan2(-(lx - x), -(lz - z)); pitch = 0.05; if (renderer.xr.isPresenting) { vrYaw = yaw; } NET.follow = false; updateGround(x, z, 99); palmStep(true); plantAt = [1e9, 1e9]; drawButtons(); }
const lp = (n, dx = 0, dz = 0) => { const c = roomOf(n).c; return [AC.x + c[0] + dx, AC.z + c[1] + dz]; };
const PLACES = [["The plaza before the temple", START.x, START.z, START.lx, START.lz, AC_FY], ["The temple courtyard", ...lp("T2", 1.5, -1.5), ...lp("T3"), AC_FY], ["The cella of Ninkarrak", ...lp("T3", 0.8, 0), AC.x + NINK.altar[0], AC.z + NINK.altar[1], AC_FY],
  ["The sacristy", ...lp("T4"), AC.x + NINK.sacristy[0], AC.z + NINK.sacristy[1], AC_FY], ["Room 5", ...lp("T5"), ...lp("T5a"), AC_FY], ["The alley", AC.x + 1.5, AC.z - 4, AC.x + 9, AC.z - 12, AC_FY],
  ["The courtyard of Puzurum", AC.x + PUZ.hearth[0] + 2.4, AC.z + PUZ.hearth[1] + 1.2, AC.x + PUZ.hearth[0], AC.z + PUZ.hearth[1], AC_FY], ["Puzurum's 'archive'", ...lp("P1"), AC.x + PUZ.archive[0], AC.z + PUZ.archive[1], AC_FY], ["The pantry and the cloves", ...lp("P3"), AC.x + PUZ.cloves[0], AC.z + PUZ.cloves[1], AC_FY],
  ["The walls, from the moat", Math.cos(Math.PI * 0.3) * 362, Math.sin(Math.PI * 0.3) * 362, 0, 0], ["The sally port", Math.cos(SALLY.a) * 303, Math.sin(SALLY.a) * 303, Math.cos(SALLY.a) * 340, 0], ["The gate (conjectural)", Math.cos(GATE.a) * 372, Math.sin(GATE.a) * 372, 0, 0],
  ["The fields", Math.cos(Math.PI * 0.7) * 560, Math.sin(Math.PI * 0.7) * 560, 0, 0], ["The river", bankW(132) - 10, 132, bankW(132) + 200, 132]];
function goPlace(k) { const [name, x, z, lx, lz, y] = PLACES[k]; teleport(x, z, lx, lz, y); if (/archive|pantry|sacristy/.test(name)) pitch = -0.55; say(`<b>${name}</b>`, 3); }
const ROOM_G = Object.fromEntries(AREA_C.rooms.map(r => [r.name, grow(r.poly, 0.7)]));   // the rooms' outlines out to the walls' middle
const inRoom = (n, x, z) => inPoly(x - AC.x, z - AC.z, ROOM_G[n]);
// indoors (under a roof): you carry an oil lamp, as people did; rooms had no windows and were lit by their doorways and by lamps
const LAMP = new THREE.PointLight(0xffc488, 0, 9, 1.4); LAMP.position.set(0.25, -0.35, -0.2); camera.add(LAMP);
function indoors(x, z, y) { for (const r of AREA_C.rooms) if (r.name !== "T2" && inRoom(r.name, x, z)) return true; const H = HOUSES.find(H => x > H.x0 && x < H.x1 && z > H.z0 && z < H.z1); if (H && y < H.fy + 2) return !(x > H.cx0 && x < H.cx1 && z > H.cz0 && z < H.cz1); const lx = x - AC.x, lz = z - AC.z; return false; }
function district(x, z, y) { const R2 = { T1: "in the temple's entry room", T2: "in the courtyard of the temple of Ninkarrak", T3: "in the cella of Ninkarrak, before the altar", T4: "in the temple's sacristy", T5: "in room 5 of the temple", T5a: "in room 5 of the temple",
    T7: "in the temple's service rooms", T8: "in the temple's service rooms", T9: "in the temple's service rooms", T10: "in the temple's service rooms", T11: "in the temple's service rooms", P1: "in Puzurum's storeroom, the 'archive'", P2: "in a storeroom of Puzurum's house", P3: "in Puzurum's pantry", B1: "in the house next to Puzurum's" };
  for (const r of AREA_C.rooms) if (inRoom(r.name, x, z)) return R2[r.name] || "in Area C";
  const lx = x - AC.x, lz = z - AC.z; if (Math.hypot(lx - LOST.court[0], lz - LOST.court[1]) < 7 && lx > 9) return "in Puzurum's house (this part reconstructed)"; if (lx > -2 && lx < 12 && lz > -16 && lz < 2) return "in the alley between the temple and the houses";
  if (x > PLAZA.x0 && x < PLAZA.x1 && z > PLAZA.z0 && z < PLAZA.z1) return "on the plaza before the temple";
  const lu = landUse(x, z); if (lu === "city") { const H = HOUSES.find(H => x > H.x0 && x < H.x1 && z > H.z0 && z < H.z1); if (H) return y > H.fy + 2 ? "on a roof (the town is reconstructed)" : "in a house (the town is reconstructed)"; return "in the streets (the town is reconstructed)"; }
  if (lu === "wall") return "in the walls"; if (lu === "glacis") return "outside the walls, by the moat"; if (lu === "water") return "in the river"; return { palms: "in a palm grove", barley: "in the barley", fallow: "on the fallow", reeds: "in the reeds", steppe: "on the steppe" }[lu] || "in the valley"; }

// ---------- the screen: what you are looking at, the card, the buttons ----------
const CSS = "background:rgba(30,24,18,.8);color:#f2e8d6;border-radius:10px;font:14px/1.5 -apple-system,Helvetica,sans-serif";
const HUD = document.createElement("div"); HUD.style.cssText = `position:fixed;left:14px;top:12px;z-index:3;padding:9px 13px;max-width:560px;display:none;${CSS}`; document.body.appendChild(HUD);
const CARD = document.createElement("div"); CARD.style.cssText = `position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:3;padding:12px 18px;max-width:760px;display:none;${CSS};font-size:15px`; document.body.appendChild(CARD);
const BAR = document.createElement("div"); BAR.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:3;display:none;flex-wrap:wrap;gap:5px 8px;padding:7px 10px;background:rgba(30,24,18,.85)"; document.body.appendChild(BAR);
const TAGN = { known: "known from excavation or texts", inferred: "inferred from the region and the time", reconstructed: "reconstructed" }, TAGC = { known: "#8ad08a", inferred: "#e8c86a", reconstructed: "#e8a07a" };
let cardT = 0, cardText = "";
function say(t, secs = 14) { cardText = t; CARD.innerHTML = t; CARD.style.display = renderer.xr.isPresenting ? "none" : "block"; cardT = secs; WRIST.dirty = true; }
function drawButtons() { if (!started) return; BAR.style.display = renderer.xr.isPresenting ? "none" : "flex"; BAR.innerHTML = "";
  const b = (label, fn, on) => { const e = document.createElement("button"); e.textContent = label; e.style.cssText = `font:600 13px -apple-system,sans-serif;padding:6px 10px;border:0;border-radius:7px;cursor:pointer;color:#f2e8d6;background:${on ? "#6a4a24" : "#3a2e22"}`; e.onclick = ev => { ev.stopPropagation(); fn(); drawButtons(); }; BAR.appendChild(e); };
  b(SOUND.muted ? "🔇 Sound off (M)" : "🔈 Sound on (M)", () => SOUND.muted = !SOUND.muted, !SOUND.muted);
  if (NET.role) b(NET.micMuted ? "🎙 Mic muted (V)" : "🎙 Mic on (V)", () => setMicMuted(!NET.micMuted), !NET.micMuted);
  if (NET.role === "guest" && NET.conn?.open) b(NET.follow ? "👣 Following your guide (F)" : "👣 Follow Guide (F)", () => NET.follow = !NET.follow, NET.follow);
  if (!NET.role) b("👥 Host a session", () => { netHost(); say("Opening a room... the code and the link will appear here.", 6); setTimeout(() => say(NET.msg || "", 30), 2500); });
  else b(`👥 Room ${NET.code}${NET.conn?.open ? " · together" : ""}`, () => { if (NET.role === "host") { navigator.clipboard?.writeText(netLink()); say(`Room <b>${NET.code}</b>. The link is copied: <span style="font-family:monospace">${netLink()}</span>`, 12); } });
  b(POINTER.on ? "🔦 Pointer on (P)" : "🔦 Pointer off (P)", () => POINTER.on = !POINTER.on, POINTER.on);
  const sel = document.createElement("select"); sel.style.cssText = "font:600 13px -apple-system,sans-serif;padding:5px;border-radius:7px;background:#3a2e22;color:#f2e8d6;border:0"; sel.innerHTML = `<option>Go to…</option>` + PLACES.map((p, k) => `<option value="${k}">${k + 1}. ${p[0]}</option>`).join(""); sel.onchange = () => { if (sel.value !== "Go to…") goPlace(+sel.value); sel.blur(); }; sel.onclick = e => e.stopPropagation(); BAR.appendChild(sel); }
// what you are looking at (or pointing at, in the headset): the nearest thing within a few degrees of your line of sight
let LOOK = null, lookT = 0;
function pickInfo() { const head = camera.getWorldPosition(V3()); let o, d; const rc = renderer.xr.isPresenting ? CTRL.find(c => c.userData.hand === "right") : null;
  if (rc) { o = rc.getWorldPosition(V3()); d = V3(0, 0, -1).applyQuaternion(rc.getWorldQuaternion(new THREE.Quaternion())); } else { o = head; d = camera.getWorldDirection(V3()); }
  let best = null, bs = 1e9; for (const I of INFO) { const v = V3(I.x - o.x, I.y - o.y, I.z - o.z), dist = v.length(); if (dist > Math.max(25, I.r * 6)) continue; const ang = v.normalize().angleTo(d), lim = Math.max(0.07, Math.atan(I.r / Math.max(1, dist))); if (ang < lim && dist * ang < bs) { bs = dist * ang + dist * 0.02; best = I; } }
  if (!best) for (const N of NEAR_INFO) if (N.test(P_.x, P_.z)) { best = N; break; } return best; }
function readLook() { if (!LOOK) return; say(`<b>${LOOK.name}</b> · <span style="color:${TAGC[LOOK.tag]}">${TAGN[LOOK.tag]}</span><br>${LOOK.text}`, 40); }

// ---------- controls on a computer ----------
addEventListener("keydown", e => { if (e.target.tagName === "INPUT") return; keys[e.code] = true; if (!started) return; if (e.code === "KeyE") readLook(); if (e.code === "KeyM") { SOUND.muted = !SOUND.muted; drawButtons(); } if (e.code === "KeyV" && NET.role) setMicMuted(!NET.micMuted);
  if (e.code === "KeyF" && NET.role === "guest") { NET.follow = !NET.follow; drawButtons(); say(NET.follow ? "Following your guide. Move (W A S D) or drag to go on your own." : "On your own again.", 4); } if (e.code === "KeyP") { POINTER.on = !POINTER.on; drawButtons(); }
  if (/^Digit[1-9]$/.test(e.code)) goPlace(+e.code.slice(5) - 1); if (e.code === "Digit0") goPlace(9); if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown"].includes(e.code) && NET.follow) { NET.follow = false; drawButtons(); } });
addEventListener("keyup", e => keys[e.code] = false);
let drag = null; renderer.domElement.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY }; start(); });
addEventListener("pointermove", e => { if (!drag) return; yaw -= (e.clientX - drag.x) * 0.0045; pitch = clampN(pitch - (e.clientY - drag.y) * 0.0045, -1.3, 1.3); if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 3 && NET.follow) { NET.follow = false; drawButtons(); } drag.x = e.clientX; drag.y = e.clientY; });
addEventListener("pointerup", () => drag = null);
const intro = document.getElementById("intro");
function start() { SOUND.init(); if (started) return; started = true; intro?.classList.add("gone"); HUD.style.display = "block"; drawButtons(); updateGround(P_.x, P_.z, 99); palmStep(true);
  say("Terqa, capital of the land of Hana, a spring morning in the reign of King Kashtiliashu, about 1700 BC. You stand on the plaza before the temple of Ninkarrak; across the alley beyond it is the house of Puzurum. Both are as the excavators found them. Look at anything and press <b>E</b> to read about it; the menu below takes you to each quarter.", 14); }
intro?.addEventListener("click", start);
// on the intro card: host or join a session
{ const card = intro?.querySelector(".card"), q = new URLSearchParams(location.search), jc = (q.get("join") || "").toUpperCase(); if (card) { const box = document.createElement("div"); box.style.cssText = "margin:10px 0;padding:10px 12px;border-radius:10px;background:rgba(90,60,30,.12)";
  box.innerHTML = `<b>Together</b> (optional): one of you hosts, the other joins from any browser.<br>
    <button id="netHostB">Host Session (VR or Desktop)</button> &nbsp; or join: <input id="netCode" maxlength="4" placeholder="CODE" value="${jc}" style="width:70px;font:600 15px monospace;text-transform:uppercase;padding:3px 6px"> <button id="netJoinB">${jc ? "Join " + jc : "Join"}</button>
    <div id="netStatus" style="margin-top:6px;font-size:13px"></div>`; card.insertBefore(box, card.lastElementChild);
  box.addEventListener("click", e => e.stopPropagation()); box.querySelector("#netHostB").onclick = () => netHost(); box.querySelector("#netJoinB").onclick = () => netJoin(); box.querySelectorAll("button").forEach(b => b.style.cssText = "font:600 14px -apple-system,sans-serif;padding:6px 12px;border-radius:8px;border:2px solid #5a3a1e;background:#5a3a1e;color:#fff;cursor:pointer");
  if (jc) netStatus(`Your partner's room is <b>${jc}</b>: click <b>Join ${jc}</b>.`); } }

// ---------- in the headset: walk with the left stick, turn with the right (in steps), point and pull the trigger to read; a panel on your left wrist ----------
const CTRL = [0, 1].map(i => { const c = renderer.xr.getController(i); rig.add(c); c.addEventListener("connected", e => { c.userData.hand = e.data.handedness; c.userData.gp = e.data.gamepad; });
  const ln = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 6).translate(0, 0.5, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: NET_COL.host, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })); ln.scale.z = 6; ln.visible = false; c.add(ln); c.userData.beam = ln;
  c.addEventListener("selectstart", () => { if (c.userData.hand !== "right") return; SOUND.init(); if (WRIST.hover) { wristPress(WRIST.hover); return; } readLook(); }); return c; });
const GRIPS = [0, 1].map(i => { const g = renderer.xr.getControllerGrip(i); rig.add(g); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.025, 0.1), M(0x3a3028))); g.addEventListener("connected", e => { if (e.data.handedness === "left") { WRIST.mesh.position.set(0, 0.06, 0.04); WRIST.mesh.rotation.set(-1.0, 0, 0); g.add(WRIST.mesh); } }); return g; });
const WRIST = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 640; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.1625), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, toneMapped: false })); mesh.renderOrder = 60; mesh.visible = false; return { c, t, mesh, btns: [], hover: null, dirty: true, key: "" }; })();
function wrap(g, text, x, y, w, lh, maxY) { let line = ""; for (const word of text.split(" ")) { if (g.measureText(line + word).width > w) { g.fillText(line, x, y); line = ""; y += lh; if (y > maxY) return; } line += word + " "; } g.fillText(line, x, y); }
function drawWrist() { const key = [WRIST.hover, cardText, LOOK?.name, SOUND.muted, NET.micMuted, NET.conn?.open, NET.code].join("|"); if (key === WRIST.key) return; WRIST.key = key; const g = WRIST.c.getContext("2d"); g.clearRect(0, 0, 1024, 640); g.fillStyle = "rgba(30,24,18,.92)"; g.beginPath(); g.roundRect(0, 0, 1024, 640, 24); g.fill();
  WRIST.btns = [["snd", SOUND.muted ? "Sound: off" : "Sound: on"], ["mic", NET.role ? (NET.micMuted ? "Mic: muted" : "Mic: on") : "Host a session"], ["next", "Next place"], ["read", "Read"]].map(([id, lab], k) => ({ id, lab, x: 14 + k * 252, y: 14, w: 240, h: 70 }));
  for (const B of WRIST.btns) { g.fillStyle = WRIST.hover === B.id ? "#7a5a34" : "#4a3a28"; g.beginPath(); g.roundRect(B.x, B.y, B.w, B.h, 12); g.fill(); g.fillStyle = "#fff"; g.font = "600 30px -apple-system,sans-serif"; g.fillText(B.lab, B.x + 18, B.y + 46); }
  g.fillStyle = "#e8c86a"; g.font = "600 28px -apple-system,sans-serif"; g.fillText(NET.role ? `Room ${NET.code}${NET.conn?.open ? " · together" : " · waiting"}` : "", 20, 124); g.fillText(LOOK ? "Pointing at: " + LOOK.name + "  (trigger: read)" : "Point at something and pull the trigger to read about it", 20, 160, 980);
  g.fillStyle = "#f2e8d6"; g.font = "26px -apple-system,sans-serif"; wrap(g, cardText.replace(/<[^>]+>/g, ""), 20, 206, 984, 33, 625); WRIST.t.needsUpdate = true; }
let placeK = 0; function wristPress(id) { if (id === "snd") SOUND.muted = !SOUND.muted; else if (id === "mic") { if (NET.role) setMicMuted(!NET.micMuted); else netHost(); } else if (id === "next") { placeK = (placeK + 1) % PLACES.length; goPlace(placeK); } else if (id === "read") readLook(); WRIST.key = ""; }
let snapReady = true, wasBtn = {};
function vrInput(dt) { let mx = 0, my = 0, run = 1; const s = renderer.xr.getSession(); for (const src of s?.inputSources || []) { const gp = src.gamepad; if (!gp) continue; const ax = gp.axes.length >= 4 ? gp.axes[2] : gp.axes[0], ay = gp.axes.length >= 4 ? gp.axes[3] : gp.axes[1], tap = i => { const k = src.handedness + i, on = gp.buttons[i]?.pressed; const r = on && !wasBtn[k]; wasBtn[k] = on; return r; };
    if (src.handedness === "left") { mx += Math.abs(ax) > 0.15 ? ax : 0; my += Math.abs(ay) > 0.15 ? ay : 0; if (gp.buttons[1]?.pressed) run = 3; if (tap(4)) { SOUND.muted = !SOUND.muted; } if (tap(5) && NET.role) setMicMuted(!NET.micMuted); }
    else { if (Math.abs(ax) > 0.7 && snapReady) { vrYaw -= Math.sign(ax) * Math.PI / 6; snapReady = false; } else if (Math.abs(ax) < 0.3) snapReady = true; if (tap(4)) readLook(); if (tap(5)) { placeK = (placeK + 1) % PLACES.length; goPlace(placeK); } } }
  // the wrist panel: the right hand's ray
  WRIST.hover = null; const rc = CTRL.find(c => c.userData.hand === "right"); if (rc) { rc.userData.beam.visible = true; const o = rc.getWorldPosition(V3()), d = V3(0, 0, -1).applyQuaternion(rc.getWorldQuaternion(new THREE.Quaternion())), ray = new THREE.Raycaster(o, d), hit = WRIST.mesh.parent ? ray.intersectObject(WRIST.mesh)[0] : null;
    if (hit) { const x = hit.uv.x * 1024, y = (1 - hit.uv.y) * 640; WRIST.hover = WRIST.btns.find(B => x > B.x && x < B.x + B.w && y > B.y && y < B.y + B.h)?.id ?? null; rc.userData.beam.scale.z = hit.distance; } else rc.userData.beam.scale.z = 6; }
  return { mx, my, run }; }
document.getElementById("vr")?.addEventListener("click", async e => { e.stopPropagation(); SOUND.init(); start(); const sess = await navigator.xr.requestSession("immersive-vr", { optionalFeatures: ["local-floor"] }); renderer.xr.setReferenceSpaceType("local-floor"); await renderer.xr.setSession(sess);
  camera.position.set(0, 0, 0); vrYaw = yaw; WRIST.mesh.visible = true; BAR.style.display = CARD.style.display = HUD.style.display = "none"; sess.addEventListener("end", () => { WRIST.mesh.visible = false; camera.position.set(0, 1.6, 0); HUD.style.display = "block"; drawButtons(); }); });
if (navigator.xr) navigator.xr.isSessionSupported("immersive-vr").then(ok => { const b = document.getElementById("vr"); if (ok && b) { b.textContent = "Enter VR"; b.style.display = "block"; } }).catch(() => {});

// ---------- each frame ----------
buildGeometry(); buildPrisms(); buildKits();
// the small things are drawn only near you
const KIT_R = IS_HEADSET ? 170 : 340; let kitT = 0; function kitLod() { if ((kitT -= 1) > 0) return; kitT = 20; for (const k in KIT) { const K = KIT[k]; if (K.im && K.near) K.im.visible = Math.hypot(K.cx - P_.x, K.cz - P_.z) < KIT_R + 70; } }
const clock = new THREE.Clock(), fwd = V3(), side = V3(); let hudT = 0;
renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 0.1), t = clock.elapsedTime, vr = renderer.xr.isPresenting; let mx = 0, my = 0, run = 1;
  if (vr) { const v = vrInput(dt); mx = v.mx; my = v.my; run = v.run; rig.rotation.y = vrYaw; fwd.set(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())); }
  else { camera.rotation.set(pitch, yaw, 0, "YXZ"); camera.getWorldDirection(fwd); if (keys.KeyW || keys.ArrowUp) my -= 1; if (keys.KeyS || keys.ArrowDown) my += 1; if (keys.KeyD) mx += 1; if (keys.KeyA) mx -= 1; if (keys.ShiftLeft || keys.ShiftRight) run = 3; if (keys.ArrowLeft) yaw += 1.6 * dt; if (keys.ArrowRight) yaw -= 1.6 * dt; }
  fwd.y = 0; fwd.normalize(); side.crossVectors(fwd, UP).normalize();
  if (started && (mx || my)) { const sp = 1.4 * run, nx = P_.x + (fwd.x * -my + side.x * mx) * sp * dt, nz = P_.z + (fwd.z * -my + side.z * mx) * sp * dt;
    if (!blocked(nx, nz, P_.y)) { P_.x = nx; P_.z = nz; } else if (!blocked(nx, P_.z, P_.y)) P_.x = nx; else if (!blocked(P_.x, nz, P_.y)) P_.z = nz; }
  if (started) followStep(dt);
  const g = standH(P_.x, P_.z, P_.y); P_.y = g > P_.y ? Math.min(g, P_.y + 4 * dt) : Math.max(g, P_.y - 9 * dt);
  rig.position.set(P_.x, P_.y, P_.z);
  updateGround(P_.x, P_.z); palmStep(); plantStep(); peopleStep(dt, t);
  for (const B of BOATS) { const bob = Math.sin(t * (B.small ? 1.3 : 0.8) + B.ph); B.G.position.y = (B.raft ? 0 : B.small ? -0.12 : -0.35) + bob * (B.small ? 0.04 : 0.025); B.G.rotation.z = bob * 0.012; }
  BOATS[0].G.position.z = -300 + ((t * 1.2) % 900); BOATS[0].G.position.x = riverX(BOATS[0].G.position.z) + 30;   // the boat under way drifts downstream with the current
  waterMat.normalMap.offset.set(t * 0.004, t * 0.012); water.position.x = Math.round(P_.x / 400) * 400; water.position.z = Math.round(P_.z / 400) * 400;
  sky.position.copy(rig.position); sun.position.copy(rig.position).addScaledVector(SUN_DIR, 200); sun.target.position.copy(rig.position);
  NINK_LIGHT.intensity = Math.hypot(P_.x - NINK_LIGHT.position.x, P_.z - NINK_LIGHT.position.z) < 30 ? 9 * (0.9 + 0.1 * Math.sin(t * 9)) : 0;
  { const on = indoors(P_.x, P_.z, P_.y); LAMP.intensity += ((on ? 5 * (0.92 + 0.08 * Math.sin(t * 11) * Math.sin(t * 7.3)) : 0) - LAMP.intensity) * Math.min(1, dt * 4); }
  netStep(dt); SOUND.step(dt); kitLod();
  lookT -= dt; if (lookT <= 0) { lookT = 0.15; LOOK = started ? pickInfo() : null; }
  cardT -= dt; if (cardT <= 0 && CARD.style.display !== "none") { CARD.style.display = "none"; cardText = ""; }
  hudT -= dt; if (hudT <= 0) { hudT = 0.25; if (!vr && started) HUD.innerHTML = `<b>Terqa, land of Hana · about 1700 BC, under King Kashtiliashu</b> · ${district(P_.x, P_.z, P_.y)}<br>` + (LOOK ? `<span style="color:#e8c86a">E: read about <b>${LOOK.name}</b></span>` : `<span style="color:#c8b898">look at something to read about it</span>`)
      + (NET.av?.seen ? ` · <span style="color:#${(NET.role === "host" ? NET_COL.guest : NET_COL.host).toString(16)}">your partner is ${NET.av.dist.toFixed(0)} m away</span>` : "") + `<br><span style="color:#a89878;font-size:12.5px">WASD walk · drag to look · shift run · E read · 1-9 places · M sound${NET.role ? " · V mic" : ""}${NET.role === "guest" ? " · F follow guide" : ""}</span>`;
    if (vr) drawWrist(); }
  renderer.render(scene, camera); });
