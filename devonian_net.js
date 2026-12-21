// ---------- together: exploring with someone else ----------
// Two people, each on their own headset or computer, in the same place and time. One hosts a room and gets a four-letter code; the other
// joins with it. The free PeerJS service only introduces the two devices; after that everything goes directly between them: where each
// of you is (head and hands, ~15 times a second), your voices, and - from the host - the site, the hour, the tide and the weather, so you
// share one world. (The animals are simulated on each device: the same animals live in the same places, but each moves on its own.)
// Each of you sees the other as a diver - wetsuit, mask, tank - with a name above; their voice comes from where they stand.
const NET = { peer: null, conn: null, role: null, code: "", name: "", otherName: "", mic: null, voice: null, av: null, sendT: 0, worldT: 0, placed: false, last: 0 };
const NET_PREFIX = "scaleworld-" + (typeof PAGE_KEY !== "undefined" ? PAGE_KEY : "devonian") + "-",   // (each world its own rooms)
  NET_ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const netEl = id => document.getElementById(id);
function netStatus(s) { const el = netEl("netStatus"); if (el) el.textContent = s; netBadge(); }
const NETBADGE = (() => { const b = document.createElement("div"); b.style.cssText = "position:fixed;top:12px;right:12px;z-index:20;background:rgba(8,20,24,.85);color:#9ae8de;font:600 15px -apple-system,Helvetica,sans-serif;padding:8px 12px;border-radius:10px;display:none;pointer-events:none";
  document.body.appendChild(b); return b; })();
function netBadge() { if (!NET.role) { NETBADGE.style.display = "none"; return; } NETBADGE.style.display = "block";
  NETBADGE.textContent = `👥 room ${NET.code}` + (NET.conn?.open ? ` · with ${NET.otherName || "your partner"}` + (NET.av ? ` (${NET.av.dist.toFixed(0)} m)` : "") : NET.role === "host" ? " · waiting for your partner" : " · connecting…"); }
// The microphone, asked for while you are clicking (browsers allow it only then). The room opens at once, without waiting for it: until you
// allow the microphone (or if you never do), a silent track stands in, and your voice replaces it the moment it is allowed.
function netSilent() { if (!NET.silent) { const ctx = SOUND.context(); NET.silent = ctx ? ctx.createMediaStreamDestination().stream : new MediaStream(); } return NET.silent; }
function netMic() { if (NET.micAsked) return; NET.micAsked = true;
  navigator.mediaDevices?.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(m => { NET.mic = m; const tr = m.getAudioTracks()[0];
      for (const sd of NET.call?.peerConnection?.getSenders?.() ?? []) if (sd.track?.kind === "audio" || !sd.track) sd.replaceTrack(tr); })
    .catch(() => say("No microphone: your partner will not hear you (you can still hear them).", 6)); }
const netOut = () => NET.mic || netSilent();
function netName() { const v = (netEl("netName")?.value || "").trim().slice(0, 16); if (v) try { localStorage.setItem("devonianName", v); } catch (e) {} return v; }
function netHost() { if (NET.peer) return; SOUND.init(); NET.role = "host"; NET.name = netName() || "Host"; netMic();
  const tryCode = () => { NET.code = Array.from({ length: 4 }, () => NET_ALPHA[Math.floor(Math.random() * NET_ALPHA.length)]).join(""); if (window.NETCODE) NET.code = window.NETCODE;
    netStatus(`Opening room ${NET.code}…`); const p = new Peer(NET_PREFIX + NET.code, { debug: 0 }); NET.peer = p;
    p.on("open", () => netStatus(`Room ${NET.code}: tell your partner this code. Waiting for them… (click anywhere else to begin)`));
    p.on("error", e => { if (e.type === "unavailable-id") { p.destroy(); NET.peer = null; tryCode(); } else netStatus(`Could not open the room (${e.type}). Check the internet connection and try again.`); });
    p.on("connection", c => { if (NET.conn?.open) { c.on("open", () => { c.send({ t: "full" }); setTimeout(() => c.close(), 800); }); return; } netWire(c); });
    p.on("call", call => { NET.call = call; call.answer(netOut()); call.on("stream", netVoice); }); };
  tryCode(); }
function netJoin() { if (NET.peer) return; const code = (netEl("netCode")?.value || "").trim().toUpperCase(); if (code.length !== 4) { netStatus("Type the four-letter room code first."); return; }
  SOUND.init(); NET.role = "guest"; NET.code = code; NET.name = netName() || "Guest"; netMic(); netStatus(`Joining room ${code}…`);
  const p = new Peer(undefined, { debug: 0 }); NET.peer = p;
  p.on("open", () => { const c = p.connect(NET_PREFIX + code, { serialization: "json" }); netWire(c);
    c.on("open", () => { const call = p.call(NET_PREFIX + code, netOut()); NET.call = call; call?.on("stream", netVoice); }); });
  p.on("error", e => netStatus(e.type === "peer-unavailable" ? `No room ${code} is open. Check the code (and that your partner has clicked Host).` : `Could not join (${e.type}). Check the internet connection and try again.`)); }
function netWire(c) { NET.conn = c;
  c.on("open", () => { c.send({ t: "hello", name: NET.name }); netStatus(NET.role === "host" ? `Your partner is connecting to room ${NET.code}…` : `Connected to room ${NET.code}. Click anywhere else to begin.`); });
  c.on("data", netData); c.on("close", netGone); c.on("error", netGone); }
function netGone() { if (!NET.conn) return; NET.conn = null; if (NET.av) { scene.remove(NET.av.g); NET.av = null; } if (NET.voice) { NET.voice.src.disconnect(); NET.voice.el.srcObject = null; NET.voice = null; }
  NET.placed = false; say(`${NET.otherName || "Your partner"} has left.`, 5); netStatus(NET.role === "host" ? `Room ${NET.code}: your partner left. Waiting for them to rejoin…` : "Disconnected."); }
function netData(m) {
  if (m.t === "hello") { NET.otherName = String(m.name || "your partner").slice(0, 16); if (!NET.av) NET.av = netAvatar(NET.role === "host" ? 0x2ab0a0 : 0xe8803a, NET.otherName);
    say(`${NET.otherName} ${NET.role === "host" ? "has joined you" : "is here"}.`, 5); netStatus(`Together with ${NET.otherName} in room ${NET.code}.`); }
  else if (m.t === "full") netStatus("That room already has two people in it.");
  else if (m.t === "pose" && NET.av) { const A = NET.av; A.tp.fromArray(m.h, 0); A.tq.fromArray(m.h, 3); A.hk = m.k; A.under = m.u; A.swim = m.s; A.last = performance.now(); if (!A.seen) { A.seen = true; A.p.copy(A.tp); A.q.copy(A.tq); } }
  else if (m.t === "world" && NET.role === "guest") {   // the host's world: the same site, hour, tide and weather
    if (m.site !== SITE_KEY && SITES[m.site]) { goSite(m.site); NET.placed = false; if (NET.av) NET.av.seen = false; }   // (wait for where they are at the new site)
    if (Math.abs(clockH - m.clock) > 0.03) clockH = m.clock; gameH = m.game; } }
// start a few steps in front of your partner, facing them
function netPlace() { if (NET.role !== "guest" || NET.placed || !started || !NET.av?.seen) return; const A = NET.av, f = V3(0, 0, -1).applyQuaternion(A.tq); f.y = 0; if (f.lengthSq() < 1e-4) f.set(0, 0, -1); f.normalize();
  const x = A.tp.x + f.x * 2.5, z = A.tp.z + f.z * 2.5; jumpTo(x, z); yaw = Math.atan2(-(A.tp.x - x), -(A.tp.z - z)); if (renderer.xr.isPresenting) vrTurn = yaw; NET.placed = true; }
// a diver: hooded head with mask and regulator, wetsuit body with a tank, arms to the hands, legs; upright on land, lying out when swimming
function netAvatar(col, name) { const g = new THREE.Group(), suit = new THREE.MeshStandardMaterial({ color: 0x1c2024, roughness: 0.6 }), acc = new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1a2c38, roughness: 0.1, metalness: 0.6 }), tankM = new THREE.MeshStandardMaterial({ color: 0xd8b030, roughness: 0.35, metalness: 0.3 });
  const head = new THREE.Group(); head.add(new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 12), suit));
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), new THREE.MeshStandardMaterial({ color: 0xd8a080, roughness: 0.7 })); face.scale.set(0.95, 1.05, 0.6); face.position.set(0, -0.01, -0.06); head.add(face);   // the face in the hood's opening
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.09, 0.04), acc); frame.position.set(0, 0.025, -0.1); head.add(frame);
  const mask = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.066, 0.02), glass); mask.position.set(0, 0.025, -0.122); head.add(mask);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.008, 6, 20), acc); strap.position.y = 0.02; strap.rotation.x = Math.PI / 2; head.add(strap);
  const reg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.05, 10), acc); reg.rotation.x = Math.PI / 2; reg.position.set(0, -0.05, -0.1); head.add(reg); g.add(head);
  const body = new THREE.Group(); const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.38, 6, 12), suit); torso.position.y = -0.42; body.add(torso);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.163, 0.163, 0.06, 16, 1, true), acc); stripe.position.y = -0.36; body.add(stripe);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.03), acc); panel.position.set(0, -0.3, -0.15); body.add(panel);   // a bright chest panel: easy to pick out at a distance
  const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.42, 6, 12), tankM); tank.position.set(0, -0.36, 0.2); body.add(tank);
  for (const sd of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.7, 4, 10), suit); leg.position.set(sd * 0.09, -1.08, 0); body.add(leg);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.32), acc); fin.position.set(sd * 0.09, -1.5, -0.1); body.add(fin); }
  g.add(body); const gloves = [0, 1].map(() => { const h = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), acc); g.add(h); return h; });
  const arms = [0, 1].map(() => { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 1, 8), suit); g.add(a); return a; });
  const c = document.createElement("canvas"); c.width = 512; c.height = 128; const x = c.getContext("2d"); x.fillStyle = "rgba(8,20,24,.8)"; x.beginPath(); x.roundRect(4, 4, 504, 120, 30); x.fill();
  x.fillStyle = "#" + col.toString(16).padStart(6, "0"); x.font = "700 64px -apple-system, Helvetica, sans-serif"; x.textAlign = "center"; x.fillText(name, 256, 86);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true })); tag.scale.set(0.6, 0.15, 1); g.add(tag);
  scene.add(g); return { g, head, body, gloves, arms, tag, p: V3(0, 0, 0), q: new THREE.Quaternion(), tp: V3(0, 0, 0), tq: new THREE.Quaternion(), hp: [V3(0, 0, 0), V3(0, 0, 0)], hk: null, dist: 0, seen: false, under: false, swim: false, last: 0 }; }
const _nv = V3(0, 0, 0), _nq = new THREE.Quaternion(), _ne = new THREE.Euler();
function netStep(dt) { if (!NET.conn?.open) { netBadge(); return; } const cam = camera.getWorldPosition(_nv.set(0, 0, 0)).clone();
  // send where you are: head (position and turn), hands if in VR
  NET.sendT -= dt; if (NET.sendT <= 0) { NET.sendT = 1 / 15; camera.getWorldQuaternion(_nq); const r = v => Math.round(v * 1000) / 1000;
    const k = renderer.xr.isPresenting ? HANDS.map(c => { const p = c.getWorldPosition(V3(0, 0, 0)); return [r(p.x), r(p.y), r(p.z)]; }) : null;
    NET.conn.send({ t: "pose", h: [r(cam.x), r(cam.y), r(cam.z), r(_nq.x), r(_nq.y), r(_nq.z), r(_nq.w)], k, u: depthNow > 0.05, s: swimming }); }
  if (NET.role === "host") { NET.worldT -= dt; if (NET.worldT <= 0) { NET.worldT = 1; NET.conn.send({ t: "world", site: SITE_KEY, clock: clockH, game: gameH }); } }
  netPlace();
  const A = NET.av; if (!A || !A.seen) { netBadge(); return; }
  // move smoothly toward the latest pose
  const k = 1 - Math.exp(-dt * 12); A.p.lerp(A.tp, k); A.q.slerp(A.tq, k); A.head.position.copy(A.p); A.head.quaternion.copy(A.q);
  _ne.setFromQuaternion(A.q, "YXZ"); A.body.position.copy(A.p); A.body.rotation.set(A.swim ? -1.35 : 0, _ne.y, 0, "YXZ");   // lying out when swimming
  for (let i = 0; i < 2; i++) { const want = A.hk && A.hk[i] ? V3(...A.hk[i]) : V3(i ? 0.22 : -0.22, A.swim ? 0 : -0.75, A.swim ? -0.3 : -0.05).applyEuler(new THREE.Euler(0, _ne.y, 0)).add(A.p);   // (no hands sent: at the sides)
    if (A.hp[i].distanceToSquared(want) > 4) A.hp[i].copy(want); else A.hp[i].lerp(want, k); }
  netDrawArms(A);
  A.tag.position.copy(A.p).add(V3(0, 0.32, 0)); A.dist = A.p.distanceTo(cam);
  // their voice comes from their head; muffled when either of you is under water
  if (NET.voice) { const P = NET.voice.pan, ctx = NET.voice.ctx, tt = ctx.currentTime; P.positionX.setTargetAtTime(A.p.x, tt, 0.05); P.positionY.setTargetAtTime(A.p.y, tt, 0.05); P.positionZ.setTargetAtTime(A.p.z, tt, 0.05);
    NET.voice.lp.frequency.setTargetAtTime(A.under || depthNow > 0.05 ? 650 : 18000, tt, 0.1); }
  if (performance.now() - A.last > 6000) A.g.visible = false; else A.g.visible = true;
  netBadge(); }
function netDrawArms(A) { const sh = [V3(-0.2, -0.22, 0), V3(0.2, -0.22, 0)];
  for (let i = 0; i < 2; i++) { const s = sh[i].applyEuler(A.body.rotation).add(A.p), h = A.hp[i]; A.gloves[i].position.copy(h); const a = A.arms[i], d = h.clone().sub(s), L = d.length(); a.position.copy(s).addScaledVector(d, 0.5); a.scale.set(1, Math.max(0.05, L), 1); a.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); } }
// the other's voice: into the sound graph, placed where they stand (a remote stream has also to be attached to a media element, muted,
// or Chrome passes only silence into the audio graph)
function netVoice(stream) { const ctx = SOUND.context(); if (!ctx || NET.voice) return; const el = document.createElement("audio"); el.srcObject = stream;   // (not "new Audio()": three.js, inlined here, has its own class of that name) el.muted = true; el.play().catch(() => {});
  const src = ctx.createMediaStreamSource(stream), lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 18000;
  const pan = ctx.createPanner(); pan.panningModel = "HRTF"; pan.distanceModel = "inverse"; pan.refDistance = 1.2; pan.rolloffFactor = 0.9; pan.maxDistance = 500;
  const gain = ctx.createGain(); gain.gain.value = 1.4; src.connect(lp).connect(pan).connect(gain).connect(ctx.destination); NET.voice = { ctx, src, lp, pan, el }; }
// the buttons on the first card
{ const n = netEl("netName"); try { if (n) n.value = localStorage.getItem("devonianName") || ""; } catch (e) {}
  netEl("netHost")?.addEventListener("click", e => { e.stopPropagation(); netHost(); });
  netEl("netJoin")?.addEventListener("click", e => { e.stopPropagation(); netJoin(); });
  netEl("together")?.addEventListener("click", e => e.stopPropagation()); }
