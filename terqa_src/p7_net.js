// ---------- together: a host (in the headset or at a computer) and a guest at a laptop ----------
// The host clicks Host and gets a four-letter room code and a link; the guest opens the link (or types the code) and clicks Join. The free
// PeerJS service only introduces the two; then everything goes directly between them: where each is (head and right hand, 30 times a
// second), whether the pointer is on, and your voices. Each sees the other as an explorer in a broad hat, with a glowing pointer beam.
const NET = { peer: null, conn: null, call: null, role: null, code: "", mic: null, micMuted: false, voice: null, av: null, sendT: 0, follow: false, fθ: 0, silent: null };
const NET_PREFIX = "scaleworld-terqa-", NET_ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const NET_COL = { host: 0xffb040, guest: 0x40e0d0 };
function netStatus(s) { const el = document.getElementById("netStatus"); if (el) el.innerHTML = s; NET.msg = s.replace(/<[^>]+>/g, ""); }
const netLink = () => location.origin + location.pathname + "?join=" + NET.code;
function netSilent() { if (!NET.silent) { const ctx = SOUND.context(); NET.silent = ctx ? ctx.createMediaStreamDestination().stream : new MediaStream(); } return NET.silent; }
// the microphone: asked for while you click; the room opens at once, a silent track standing in until you allow it
function netMic() { if (NET.micAsked) return; NET.micAsked = true; navigator.mediaDevices?.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(m => { NET.mic = m; m.getAudioTracks()[0].enabled = !NET.micMuted;
  for (const sd of NET.call?.peerConnection?.getSenders?.() ?? []) if (sd.track?.kind === "audio" || !sd.track) sd.replaceTrack(m.getAudioTracks()[0]); }).catch(() => say("No microphone: your partner will not hear you, but you will hear them.", 6)); }
const netOut = () => NET.mic || netSilent();
function setMicMuted(v) { NET.micMuted = v; for (const tr of NET.mic?.getAudioTracks() ?? []) tr.enabled = !v; drawButtons(); }
function netHost() { if (NET.peer) return; SOUND.init(); NET.role = "host"; netMic();
  const tryCode = () => { NET.code = Array.from({ length: 4 }, () => NET_ALPHA[(Math.random() * NET_ALPHA.length) | 0]).join(""); if (window.NETCODE) NET.code = window.NETCODE; netStatus(`Opening room <b>${NET.code}</b>…`); const p = new Peer(NET_PREFIX + NET.code, { debug: 0 }); NET.peer = p;
    p.on("open", () => { netStatus(`Room <b style="font-size:22px;letter-spacing:3px">${NET.code}</b> is open. Send your partner this link: <br><input id="netLink" readonly value="${netLink()}" style="width:100%;font:13px monospace;padding:4px;margin:6px 0"> <button id="netCopy">Copy the link</button><br>Waiting for them… you can begin now (click anywhere else, or Enter VR).`);
      document.getElementById("netCopy")?.addEventListener("click", e => { e.stopPropagation(); navigator.clipboard?.writeText(netLink()); e.target.textContent = "Copied"; }); document.getElementById("netLink")?.addEventListener("click", e => { e.stopPropagation(); e.target.select(); }); drawButtons(); });
    p.on("error", e => { if (e.type === "unavailable-id") { p.destroy(); NET.peer = null; tryCode(); } else netStatus(`Could not open the room (${e.type}). Check the internet connection and try again.`); });
    p.on("connection", c => { if (NET.conn?.open) { c.on("open", () => { c.send({ t: "full" }); setTimeout(() => c.close(), 800); }); return; } netWire(c); });
    p.on("call", call => { NET.call = call; call.answer(netOut()); call.on("stream", netVoice); }); };
  tryCode(); }
function netJoin(code) { if (NET.peer) return; code = (code || document.getElementById("netCode")?.value || "").trim().toUpperCase(); if (code.length !== 4) { netStatus("Type the four-letter room code first."); return; }
  SOUND.init(); NET.role = "guest"; NET.code = code; netMic(); netStatus(`Joining room <b>${code}</b>…`); const p = new Peer(undefined, { debug: 0 }); NET.peer = p;
  p.on("open", () => { const c = p.connect(NET_PREFIX + code, { serialization: "json" }); netWire(c); c.on("open", () => { const call = p.call(NET_PREFIX + code, netOut()); NET.call = call; call?.on("stream", netVoice); }); });
  p.on("error", e => netStatus(e.type === "peer-unavailable" ? `No room <b>${code}</b> is open. Check the code, and that your partner has clicked Host.` : `Could not join (${e.type}). Check the internet connection and try again.`)); }
function netWire(c) { NET.conn = c;
  c.on("open", () => { c.send({ t: "hello", role: NET.role }); if (NET.role === "guest") { netStatus(`Connected to room <b>${NET.code}</b>. Click anywhere to begin; <b>Follow Guide</b> keeps you beside your partner.`); } else { netStatus(`Your partner has joined room <b>${NET.code}</b>.`); say("Your partner has joined. You will hear them from where they stand.", 6); } drawButtons(); });
  c.on("data", netData); c.on("close", netGone); c.on("error", netGone); }
function netGone() { if (!NET.conn) return; NET.conn = null; NET.follow = false; if (NET.av) { scene.remove(NET.av.g, NET.av.beam, NET.av.dot); NET.av = null; } if (NET.voice) { try { NET.voice.src.disconnect(); } catch (e) {} NET.voice = null; } say("Your partner has left.", 6); netStatus(NET.role === "host" ? `Room <b>${NET.code}</b>: your partner left. They can join again with the same link.` : "Disconnected."); drawButtons(); }
function netData(m) { if (m.t === "full") { netStatus("That room already has two people in it."); return; }
  if (m.t === "s") { if (!NET.av) NET.av = netAvatar(NET.role === "host" ? NET_COL.guest : NET_COL.host); const A = NET.av; A.th.fromArray(m.h, 0); A.tq.fromArray(m.h, 3); A.tr.fromArray(m.r, 0); A.trq.fromArray(m.r, 3); A.beamOn = !!m.b; A.vr = !!m.vr; A.yaw = m.y; if (!A.seen) { A.seen = true; A.h.copy(A.th); A.q.copy(A.tq); A.r.copy(A.tr); A.rq.copy(A.trq); } } }
// the explorer: khaki shirt and trousers, a broad-brimmed hat with a coloured band, a satchel; a hand, and the pointer's beam
function netAvatar(col) { const g = new THREE.Group(), khaki = M(0xb8a47a), dark = M(0x5a4a36), skin = M(0xc8946a), band = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.6 });
  const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m; };
  const body = new THREE.Group(); g.add(body); const ab = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; body.add(m); return m; };
  ab(new THREE.CapsuleGeometry(0.19, 0.42, 4, 10), khaki, 0, -0.58, 0, 1, 1, 0.75); for (const s of [-1, 1]) ab(new THREE.CapsuleGeometry(0.07, 0.72, 3, 8), dark, s * 0.1, -1.18, 0); ab(new THREE.BoxGeometry(0.28, 0.3, 0.12), dark, 0.05, -0.55, -0.17);
  for (const s of [-1, 1]) ab(new THREE.CapsuleGeometry(0.055, 0.42, 3, 8), khaki, s * 0.25, -0.62, 0.02, 1, 1, 1);
  const head = new THREE.Group(); g.add(head); const ah = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; head.add(m); return m; };
  ah(new THREE.SphereGeometry(0.11, 14, 10), skin, 0, 0, 0, 0.92, 1.1, 1); ah(new THREE.CylinderGeometry(0.26, 0.26, 0.02, 24), khaki, 0, 0.08, 0); ah(new THREE.CylinderGeometry(0.11, 0.125, 0.13, 16), khaki, 0, 0.15, 0); ah(new THREE.CylinderGeometry(0.127, 0.127, 0.035, 16), band, 0, 0.11, 0);
  for (const s of [-1, 1]) ah(new THREE.SphereGeometry(0.015, 6, 4), M(0x1a1410), s * 0.035, 0.015, -0.098);
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), skin); scene.add(hand);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 6).translate(0, 0.5, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })); beam.scale.z = 8; scene.add(beam);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: col })); scene.add(dot); scene.add(g);
  return { g, body, head, hand, beam, dot, h: V3(), q: new THREE.Quaternion(), r: V3(), rq: new THREE.Quaternion(), th: V3(), tq: new THREE.Quaternion(), tr: V3(), trq: new THREE.Quaternion(), dist: 0, seen: false, yaw: 0 }; }
const _nv = V3(), _nq = new THREE.Quaternion(), _ne = new THREE.Euler(), _nf = V3();
// your head and right hand, in the world: in the headset the controller; at a computer a hand below and right of your eyes, pointing where you look
function myPose() { const head = camera.getWorldPosition(V3()), hq = camera.getWorldQuaternion(new THREE.Quaternion()); let hand, rq, beam = !!POINTER.on;
  const rc = renderer.xr.isPresenting ? CTRL.find(c => c.userData.hand === "right") : null; if (rc) { hand = rc.getWorldPosition(V3()); rq = rc.getWorldQuaternion(new THREE.Quaternion()); beam = true; }
  else { hand = head.clone().add(V3(0.22, -0.32, -0.3).applyQuaternion(hq)); rq = hq.clone(); } return { head, hq, hand, rq, beam }; }
function netStep(dt) { if (!NET.conn?.open) return; NET.sendT -= dt;
  if (NET.sendT <= 0) { NET.sendT = 1 / 30; const p = myPose(); _ne.setFromQuaternion(p.hq, "YXZ"); NET.conn.send({ t: "s", h: [p.head.x, p.head.y, p.head.z, p.hq.x, p.hq.y, p.hq.z, p.hq.w], r: [p.hand.x, p.hand.y, p.hand.z, p.rq.x, p.rq.y, p.rq.z, p.rq.w], b: p.beam ? 1 : 0, vr: renderer.xr.isPresenting ? 1 : 0, y: _ne.y }); }
  const A = NET.av; if (!A?.seen) return; const k = 1 - Math.exp(-dt * 14); A.h.lerp(A.th, k); A.q.slerp(A.tq, k); A.r.lerp(A.tr, k); A.rq.slerp(A.trq, k);
  A.head.position.copy(A.h); A.head.quaternion.copy(A.q); _ne.setFromQuaternion(A.q, "YXZ"); A.body.position.copy(A.h); A.body.rotation.set(0, _ne.y, 0);
  A.hand.position.copy(A.r); A.beam.position.copy(A.r); A.beam.quaternion.copy(A.rq); A.beam.visible = A.dot.visible = A.beamOn;
  // the beam stops where it meets the ground or a wall (stepping along it)
  _nf.set(0, 0, -1).applyQuaternion(A.rq); let L = 12; for (let s = 0.3; s < 12; s += 0.3) { _nv.copy(A.r).addScaledVector(_nf, s); if (_nv.y < standH(_nv.x, _nv.z, _nv.y + 0.4) + 0.02 || solidTop(_nv.x, _nv.z) > _nv.y) { L = s; break; } }
  A.beam.scale.z = L; A.dot.position.copy(A.r).addScaledVector(_nf, L); A.dist = A.h.distanceTo(camera.getWorldPosition(_nv));
  if (NET.voice) { const pn = NET.voice.pan; pn.positionX.value = A.h.x; pn.positionY.value = A.h.y; pn.positionZ.value = A.h.z; } }
// Follow Guide: for the guest; you glide to a spot beside and a little behind your partner, slowly circling, and look where they look
function followStep(dt) { if (!NET.follow || !NET.av?.seen || renderer.xr.isPresenting) return; const A = NET.av; NET.fθ += dt * 0.07;
  const fwd = V3(0, 0, -1).applyQuaternion(A.q); fwd.y = 0; if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1); fwd.normalize(); const side = Math.sin(NET.fθ) > 0 ? 1 : -1, ang = Math.PI * 0.75 * side + 0.35 * Math.sin(NET.fθ * 0.7);
  const off = fwd.clone().applyAxisAngle(UP, ang).multiplyScalar(2.8), tx = A.h.x + off.x, tz = A.h.z + off.z, k = 1 - Math.exp(-dt * 1.4);
  const nx = P_.x + (tx - P_.x) * k, nz = P_.z + (tz - P_.z) * k; if (!blocked(nx, nz, P_.y) || Math.hypot(tx - P_.x, tz - P_.z) > 12) { P_.x = nx; P_.z = nz; } if (Math.hypot(tx - P_.x, tz - P_.z) > 40) { P_.x = tx; P_.z = tz; } P_.y = standH(P_.x, P_.z, A.h.y - 1.0);
  const look = A.h.clone().addScaledVector(V3(0, 0, -1).applyQuaternion(A.q), 6), dx = look.x - P_.x, dy = look.y - (P_.y + 1.6), dz = look.z - P_.z, ty = Math.atan2(-dx, -dz), tp = Math.atan2(dy, Math.hypot(dx, dz));
  yaw += Math.atan2(Math.sin(ty - yaw), Math.cos(ty - yaw)) * Math.min(1, dt * 1.6); pitch += (clampN(tp, -0.8, 0.8) - pitch) * Math.min(1, dt * 1.6); }
function netVoice(stream) { const ctx = SOUND.context(); if (!ctx || NET.voice) return; const el = document.createElement("audio"); el.srcObject = stream; el.muted = true; el.play?.().catch(() => {});
  const src = ctx.createMediaStreamSource(stream), pan = ctx.createPanner(); pan.panningModel = "HRTF"; pan.distanceModel = "inverse"; pan.refDistance = 2; pan.rolloffFactor = 0.6; const g = ctx.createGain(); g.gain.value = 1.4; src.connect(g); g.connect(pan); pan.connect(ctx.destination); NET.voice = { src, pan, el }; }

