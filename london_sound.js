// london_sound.js -- the sounds of London on Michaelmas, 29 September 1285: real recordings (CC0 and CC BY only; credits on the title card
// and the credits page), placed where their sources are, so they come from the right side and fade with distance. No footsteps of your own.
// Bells: the parish churches, St Paul's and the abbey call to the services of the day (the hours here are typical), and at dusk the curfew
// rings from St Martin-le-Grand, as the City's statutes of 1285 ordered (after it, taverns shut and no one was to go about armed). The street:
// the murmur of the people round you, carts and horses, pigs rooting behind the houses (London's records are full of complaints about them),
// hens and geese in the yards (Michaelmas was the day for a goose), dogs. Work: the smiths' anvils, masons' chisels at the building sites,
// mallets at the boatyards. Birds: red kites over the streets (the scavengers of medieval towns), ravens and crows, rooks and jackdaws round
// the churches, gulls over the river, sparrows round the houses. The Thames: lapping at the shore, and the roar of the water pouring through
// the narrow arches of the new stone London Bridge. Wind outside; the fire inside a house. Built into london1066.html (1285 only) by build.py.
const LSND = { ctx: null, on: false, bufs: {}, beds: {}, loops: new Map(), t: 0, next: {}, bellUntil: 0, rang: {} };
function lsInit() { if (LSND.ctx || ERA !== 1285 || FORGE) return; if (typeof LN_SOUNDS === "undefined") { LSND.want = true; const sc = document.createElement("script"); sc.src = "london_data/sounds/sounds1285.js"; document.head.appendChild(sc); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const ctx = new AC(); LSND.ctx = ctx;
  LSND.master = ctx.createGain(); LSND.master.gain.value = 0.9; LSND.master.connect(ctx.destination);
  LSND.muffle = ctx.createBiquadFilter(); LSND.muffle.type = "lowpass"; LSND.muffle.frequency.value = 20000; LSND.out = ctx.createGain(); LSND.out.connect(LSND.muffle); LSND.muffle.connect(LSND.master);   // outdoors (muffled when you are inside a house)
  LSND.inside = ctx.createGain(); LSND.inside.connect(LSND.master);
  Promise.all(Object.entries(LN_SOUNDS).map(([k, list]) => Promise.all(list.map(u => fetch(u).then(r => r.arrayBuffer()).then(a => new Promise((ok, no) => ctx.decodeAudioData(a, ok, no))).catch(() => null))).then(b => { LSND.bufs[k] = b.filter(Boolean); }))).then(() => { LSND.on = true; lsBeds(); });
  const resume = () => { if (ctx.state !== "running") ctx.resume(); }; addEventListener("pointerdown", resume); addEventListener("keydown", resume); resume(); }
function lsLoaded() { if (LSND.want) { LSND.want = false; lsInit(); } }
window.lsLoaded = lsLoaded;   // (the sound file calls it when it has loaded; this page's code is not in the global scope)
const lsHas = k => LSND.bufs[k] && LSND.bufs[k].length > 0;
function lsBed(k, bus, vol = 0) { if (!lsHas(k)) return null; const ctx = LSND.ctx, s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = LSND.bufs[k][0]; s.loop = true; g.gain.value = vol; s.connect(g); g.connect(bus); s.start(0, Math.random() * s.buffer.duration); return { s, g }; }
function lsBeds() { const B = LSND.beds; B.wind = lsBed("wind", LSND.out); B.crowd = lsBed("crowd", LSND.out); B.river = lsBed("river", LSND.out); B.rush = lsBed("rush", LSND.out); B.fire = lsBed("fire", LSND.inside); B.sparrows = lsBed("sparrows", LSND.out); }
// a sound from a place: a panner (equal-power: cheap enough for the headset), fading with distance from ref metres
function lsPanner(x, y, z, ref, max = 600) { const p = LSND.ctx.createPanner(); p.panningModel = "equalpower"; p.distanceModel = "inverse"; p.refDistance = ref; p.maxDistance = max; p.rolloffFactor = 1;
  if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); return p; }
function lsAt(k, x, y, z, vol = 1, ref = 6, rate = 1) { if (!LSND.on || !lsHas(k)) return null; const ctx = LSND.ctx, L = LSND.bufs[k], s = ctx.createBufferSource(), g = ctx.createGain(), p = lsPanner(x, y, z, ref);
  s.buffer = L[(Math.random() * L.length) | 0]; s.playbackRate.value = rate * (0.94 + Math.random() * 0.12); g.gain.value = vol; s.connect(g); g.connect(p); p.connect(LSND.out); s.start(); return s; }
// a loop tied to something that stays or moves (an anvil, a cart): started when you come near, stopped when you leave
function lsLoop(id, k, x, y, z, vol, ref, range) { const L = LSND.loops; let e = L.get(id); const d = Math.hypot(x - lsEar.x, z - lsEar.z);
  if (d > range) { if (e) { e.s.stop(); L.delete(id); } return; }
  if (!e) { if (!lsHas(k)) return; const ctx = LSND.ctx, s = ctx.createBufferSource(), g = ctx.createGain(), p = lsPanner(x, y, z, ref); s.buffer = LSND.bufs[k][(Math.random() * LSND.bufs[k].length) | 0]; s.loop = true; s.playbackRate.value = 0.95 + Math.random() * 0.1; g.gain.value = vol; s.connect(g); g.connect(p); p.connect(LSND.out); s.start(0, Math.random() * s.buffer.duration); e = { s, g, p }; L.set(id, e); }
  if (e.p.positionX) { e.p.positionX.value = x; e.p.positionY.value = y; e.p.positionZ.value = z; } else e.p.setPosition(x, y, z); e.seen = LSND.t; }
const lsEar = { x: 0, y: 0, z: 0 }, _lsF = new THREE.Vector3(), _lsU = new THREE.Vector3(), _lsQ = new THREE.Quaternion(), _lsP = new THREE.Vector3();
const lsFade = (b, v, dt) => { if (b) b.g.gain.value += (v - b.g.gain.value) * Math.min(1, dt * 1.5); };
// the bells: which churches ring, and when (typical hours for the day's services; the curfew at dusk, from St Martin-le-Grand)
const LS_MARTIN = LL(51.5157, -0.0975);
const LS_HOURS = [[6, "Prime and the morning mass"], [9, "Terce and the high mass of the feast of St Michael"], [12, "Sext"], [15, "None"], [17.5, "Vespers"]];
function lsRing(x, z, n, big) { const ctx = LSND.ctx, t0 = ctx.currentTime, gap = big ? 4.2 : 3.0 + Math.random() * 0.8; for (let i = 0; i < n; i++) setTimeout(() => lsAt(big ? "bell_big" : "bell", x, 18, z, big ? 1.4 : 1.0, big ? 60 : 35, big ? 0.85 : 1), i * gap * 1000 + Math.random() * 300); }
function lsBells() { const hour = SIM / 3600, S = sunAt(hour);
  for (const [h, what] of LS_HOURS) if (hour >= h && hour < h + 0.05 && !LSND.rang[h]) { LSND.rang[h] = true; const near = CHURCHES.map(C => [C, Math.hypot(C.x - P_.x, C.z - P_.z)]).filter(([, d]) => d < 900).sort((a, b) => a[1] - b[1]).slice(0, 4);
    near.forEach(([C], i) => setTimeout(() => lsRing(C.x + (C.nl || 14) / 2, C.z, 10 + ((Math.random() * 6) | 0), false), i * 1800 + Math.random() * 1500)); }
  if (S.el < -0.02 && hour > 16 && !LSND.rang.curfew) { LSND.rang.curfew = true; lsRing(LS_MARTIN[0], LS_MARTIN[1], 24, true); say("The curfew bell is ringing from St Martin-le-Grand: under the City's new statutes of 1285 the taverns must shut now, and no one may go about armed after it.", 9); }
  if (hour < 1) LSND.rang = {}; }
// each frame: where your ears are, how loud each bed is, and now and then a call from something near
function lsStep(dt) { if (!LSND.on) return; const ctx = LSND.ctx; LSND.t += dt; const L = ctx.listener; camera.getWorldPosition(_lsP); camera.getWorldQuaternion(_lsQ); _lsF.set(0, 0, -1).applyQuaternion(_lsQ); _lsU.set(0, 1, 0).applyQuaternion(_lsQ);
  if (L.positionX) { L.positionX.value = _lsP.x; L.positionY.value = _lsP.y; L.positionZ.value = _lsP.z; L.forwardX.value = _lsF.x; L.forwardY.value = _lsF.y; L.forwardZ.value = _lsF.z; L.upX.value = _lsU.x; L.upY.value = _lsU.y; L.upZ.value = _lsU.z; } else { L.setPosition(_lsP.x, _lsP.y, _lsP.z); L.setOrientation(_lsF.x, _lsF.y, _lsF.z, _lsU.x, _lsU.y, _lsU.z); }
  lsEar.x = P_.x; lsEar.y = _lsP.y; lsEar.z = P_.z; const inHouse = !!INSIDE_H, city = CITY.inside(P_.x, P_.z), day = clampN(sunAt(SIM / 3600).el * 6 + 0.3, 0, 1);
  LSND.muffle.frequency.value += ((inHouse ? 650 : 20000) - LSND.muffle.frequency.value) * Math.min(1, dt * 3); LSND.out.gain.value += ((inHouse ? 0.5 : 1) - LSND.out.gain.value) * Math.min(1, dt * 3);
  // how many people are near you sets the murmur
  let near = 0; for (const A of AG2) { if (!A.shown) continue; const d = Math.hypot(A.x - P_.x, A.z - P_.z); if (d < 30) near += d < 10 ? 1 : 0.5; }
  const rd = Math.max(0, THAMES.d(P_.x, P_.z) - RIVER_HW), bd = BRIDGE.d(P_.x, P_.z);
  lsFade(LSND.beds.crowd, clampN(near / 18, 0, 1) * 0.55 * (0.3 + 0.7 * day), dt); lsFade(LSND.beds.wind, inHouse ? 0.05 : city ? 0.12 : 0.28, dt);
  lsFade(LSND.beds.river, 0.5 * clampN(1 - rd / 90, 0, 1), dt); lsFade(LSND.beds.rush, 0.9 * (0.15 + 0.85 * (self.RACE ?? 1)) * clampN(1 - bd / 260, 0, 1) ** 1.5, dt);   // the roar follows the tide: loud when the race runs, faint at slack water
  lsFade(LSND.beds.fire, inHouse ? 0.5 : 0, dt); lsFade(LSND.beds.sparrows, city && !inHouse ? 0.18 * day : 0, dt);
  // the forges' anvils, the building sites' chisels, the boatyards' mallets
  for (const m of MARKS) { if (/forge|farrier|smithy/i.test(m.name)) lsLoop("f" + m.name + m.x, "anvil", m.x, 1, m.z, 0.9, 5, 70); else if (/crane|masons/i.test(m.name)) lsLoop("m" + m.name + m.x, "chisel", m.x, 1, m.z, 0.8, 5, 70); }
  for (const A of AG2) if (A.kind === "hammer" && A.fixed && !A.farm) lsLoop("h" + A.i, "mallet", A.fixed[0], 1, A.fixed[1], 0.6, 4, 45);
  // carts and horses on the road
  for (let i = 0; i < VEH.length; i++) { const V = VEH[i]; if (V.mode === "off") { const e = LSND.loops.get("v" + i); if (e) { e.s.stop(); LSND.loops.delete("v" + i); } continue; } lsLoop("v" + i, V.type === "oxcart" || V.type === "horsecart" ? "cart" : "hooves", V.x, 0.5, V.z, 0.7, 5, 50); }
  for (const [id, e] of LSND.loops) if (e.seen !== LSND.t && LSND.t - (e.seen || 0) > 1) { e.s.stop(); LSND.loops.delete(id); }
  // now and then, a call from something near (each kind on its own clock)
  const chance = (k, every) => { LSND.next[k] = (LSND.next[k] ?? every * Math.random()) - dt; if (LSND.next[k] > 0) return false; LSND.next[k] = every * (0.5 + Math.random()); return true; };
  const around = (r0, r1, y = 2) => { const a = Math.random() * 6.28, r = r0 + Math.random() * (r1 - r0); return [P_.x + Math.cos(a) * r, y, P_.z + Math.sin(a) * r]; };
  if (!inHouse || Math.random() < 0.3) {
    for (const B of BEASTS) { const d = Math.hypot(B.x - P_.x, B.z - P_.z); if (d > 35) continue; if (Math.random() < dt * (B.sp === "pig" ? 0.12 : 0.08)) lsAt(B.sp === "pig" ? "pig" : "sheep", B.x, 0.5, B.z, 0.8, 3); }
    if (day > 0.3 && chance("kite", 28)) { const [x, , z] = around(20, 80); lsAt("kite", x, 40, z, 0.9, 25); }
    if (chance("crow", 22)) { const [x, , z] = around(15, 70); lsAt(Math.random() < 0.5 ? "raven" : "crow", x, 15, z, 0.7, 12); }
    if (rd < 250 && chance("gull", 12)) { const [x, , z] = around(10, 60); lsAt("gull", x, 20, z, 0.8, 15); }
    { const ch = CHURCHES.find(C => Math.hypot(C.x - P_.x, C.z - P_.z) < 140); if (ch && chance("rook", 14)) lsAt(Math.random() < 0.5 ? "jackdaw" : "rook", ch.x, 14, ch.z, 0.7, 12); }
    if (city && day > 0.2) { if (chance("hen", 16)) { const [x, y, z] = around(12, 45, 0.5); lsAt("hens", x, y, z, 0.6, 5); } if (chance("goose", 24)) { const [x, y, z] = around(15, 60, 0.5); lsAt("geese", x, y, z, 0.7, 6); } }
    if (chance("dog", 40)) { const [x, y, z] = around(30, 120, 0.5); lsAt("dog", x, y, z, 0.6, 8); }
    for (const V of VEH) if (V.mode !== "off" && Math.hypot(V.x - P_.x, V.z - P_.z) < 30 && Math.random() < dt * 0.03) lsAt("horse", V.x, 1.5, V.z, 0.8, 5);
    if (rd < 40 && chance("oars", 18)) { const [x, y, z] = around(25, 70, 0.2); lsAt("oars", x, y, z, 0.6, 6); } }
  lsBells(); }
