// forge.js -- appended to london1066.js for forge.html (FORGE_MODE = true). In mixed reality your room is a smith's workshop on the Fleet, outside
// Ludgate, at Michaelmas 1285. Walter the smith, your master, teaches you to forge an iron cramp for St Paul's New Work, the cathedral's new Gothic
// choir (building since the 1250s): a bar with both ends drawn to a point and turned down, which the masons set in lead across the joint between two
// stones so the stones can't pull apart. He tells you each step and stops you when you go wrong. Your door is the smithy's door: out of it is London.
//
// The smithing, as it was done: a charcoal fire on a raised hearth, blown by a great leather bellows worked by a pole; a block anvil (no horn: the horned
// anvil came later) on an elm stump; tongs in the left hand, a hand hammer in the right. Wrought iron is worked hot: from a bright orange to a yellow
// heat (about 1,000-1,200 °C) it moves easily under the hammer; below a red heat (about 750 °C) it cracks and splits; held too long at a white heat it
// burns, throwing sparks, and the burnt iron crumbles. Wrought iron has almost no carbon, so quenching it in water doesn't harden it.
const FG = { G: null, step: 0, air: 0, made: 0, sim: null, said: "", saidT: 0, hint: "", lastBlow: 0, coldN: 0, flatN: 0, lastRoll: null, burnT: [0, 0, 0], voice: true, hands: { L: { held: null }, R: { held: null } }, prevHead: null, pumpY: null, bar: null };
const FORGE_L = 0.40, FT = 0.012, FW = 0.025;   // the bar: 40 cm long, 25 by 12 mm (an inch by half an inch), from the iron merchants' stock
// the steps, in the master's words
const STEPS = [
  { id: "fire", text: "First the fire. Take the bellows pole by its end (right grip) and pull it down, let it rise, and again: long, steady strokes, till the charcoal glows bright." },
  { id: "take", text: "Good fire. Now take the tongs off the rack (left grip), and grip the bar lying on the hearth's edge by one end (left trigger)." },
  { id: "heatA", text: "Lay the far end in the heart of the fire, over the blast, and keep the bellows going with your other hand. Watch it: dull red, cherry, orange... we want a bright orange, near yellow." },
  { id: "drawA", text: "That's the heat. Quick, to the anvil: lay the hot end flat on the face and strike it with the hammer (right grip) to draw it to a blunt point. Turn it a quarter turn between blows, so it stays square." },
  { id: "bendA", text: "A good point. Now hang the hot end over the anvil's edge, a thumb's length (4 cm) past it, and strike down on what hangs over, to turn it down square." },
  { id: "regrip", text: "That's one leg. Put it down on the anvil and take it up again by the bent end, so you can work the other end the same way." },
  { id: "heatB", text: "Now this end in the fire. Bellows again, and watch for the bright orange." },
  { id: "drawB", text: "To the anvil: draw this end to a point too, turning it as you go." },
  { id: "bendB", text: "And bend it down over the edge, the same way as the first: with the first leg pointing down, so both legs turn the same side, like a staple." },
  { id: "true", text: "Lay it flat on the face, legs down over the far side, and give the middle a few light blows to take out any twist." },
  { id: "check", text: "Hold it up against the masons' mould on the wall, by the rack: the legs must fall in the sinkings they've cut for them." },
  { id: "cool", text: "Right as rain. Wrought iron doesn't harden in water, so cool it in the slack tub and lay it with the others." },
  { id: "done", text: "That's a cramp. The masons set it in lead across the joint, so the stones of the parapet can't pull apart. They want forty more for the New Work. Take up the next bar from the hearth when you're ready." }];
function fgSay(text, priority = false) { const now = performance.now() / 1000; if (!priority && text === FG.said && now - FG.saidT < 8) return; FG.said = text; FG.saidT = now; say("<b>Walter the smith</b> · " + text, 12); fgPanel(); if (FG.voice && window.speechSynthesis) { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.replace(/\([^)]*\)/g, "")); u.lang = "en-GB"; u.rate = 0.98; u.pitch = 0.85; speechSynthesis.speak(u); } catch (e) {} } }
function fgGoStep(i) { if (i === 2) FG.workEnd = 1 - FG.bar.end; FG.step = i; FG.flatN = 0; FG.lastRoll = null; fgSay(STEPS[i].text, true); }

// ---------- fitting the forge into your room: the hearth against a wall (one without a window if it can), the bellows beside it, the anvil in front ----------
function forgeFit(F, walls, furn, bx, dd, CH, P, ctr) { const wins = P.filter(p => /window/i.test(p.label)).map(p => mrhPlane(p, ctr));
  const clearAt = (p, r) => { for (const f of furn) { const d = p.clone().sub(f.c), u = Math.max(0, Math.abs(d.dot(f.xa)) - f.L / 2), v = Math.max(0, Math.abs(d.dot(f.za)) - f.W / 2); if (Math.hypot(u, v) < r) return false; } if (dd && p.distanceTo(dd.pos) < r + 0.6) return false; return true; };
  const hasWin = w => wins.some(q => Math.abs(q.pos.clone().sub(w.pos).dot(w.n)) < 0.3);
  // the forge's footprint in its own frame (x along the wall, z into the room): hearth, bellows, anvil, tub, master
  const SPOTS = [[0, 0.5, 0.65], [-1.05, 0.55, 0.5], [0.15, 1.55, 0.45], [0.85, 1.2, 0.35], [-0.95, 2.15, 0.35], [1.15, 0.3, 0.3]];
  let best = null, bs = -1;
  for (const w of walls) { if (w.W < 2.0) continue; const into = w.n.clone(); if (into.dot(ctr.clone().setY(0).sub(w.pos.clone().setY(0))) < 0) into.negate();
    for (let u = -w.W / 2 + 1.3; u <= w.W / 2 - 1.3 + 1e-6; u += 0.2) { const base = w.pos.clone().setY(0).addScaledVector(w.t, u); let ok = 0; for (const [x, z, r] of SPOTS) if (clearAt(base.clone().addScaledVector(w.t, x).addScaledVector(into, z), r)) ok++;
      const score = ok * 10 - (hasWin(w) ? 15 : 0) - Math.abs(u) * 0.5; if (score > bs) { bs = score; best = { base, t: w.t.clone(), n: into }; } } }
  if (!best) { const cam = (MRH.camLocal || V3(0, 0, 0)).clone().setY(0), f = (MRH.camFwd || V3(0, 0, -1)).clone().setY(0).normalize(); best = { base: cam.addScaledVector(f, 2.8), t: V3(f.z, 0, -f.x), n: f.clone().negate() }; }
  const G = new THREE.Group(); G.position.copy(best.base); G.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(best.t, UP, V3().crossVectors(best.t, UP))); if (V3(0, 0, 1).applyQuaternion(G.quaternion).dot(best.n) < 0) G.rotateY(Math.PI); F.add(G); FG.G = G; FG.CH = CH;
  const iron = new THREE.MeshStandardMaterial({ color: 0x2e2c2a, metalness: 0.6, roughness: 0.55 }), wood = MRH_M.oak, stone = MRH_M.stone, daub = MRH_M.daub, leather = new THREE.MeshStandardMaterial({ color: 0x4a3220, roughness: 0.8 });
  const box = (mat, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); G.add(m); return m; }, cyl = (mat, r0, r1, h, x, y, z, seg = 14) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat); m.position.set(x, y, z); G.add(m); return m; };
  // the hearth: a raised hearth of stone and clay, 1.1 by 0.9 m and 75 cm high, a hollow for the fire in its top, and over it a hood of daub up to the roof
  box(new THREE.MeshStandardMaterial({ map: stone.map, color: 0x6e645a, roughness: 1 }), 1.1, 0.75, 0.9, 0, 0.375, 0.5); box(new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: 1 }), 1.06, 0.02, 0.86, 0, 0.76, 0.5);
  const hoodH = Math.max(0.4, CH - 1.75); { const g = new THREE.CylinderGeometry(0.32, 0.75, hoodH, 4, 1, true); g.rotateY(Math.PI / 4); g.scale(1, 1, 0.85); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: daub.map, color: 0x6a645c, roughness: 1, side: THREE.DoubleSide })); m.position.set(0, 1.75 + hoodH / 2, 0.42); G.add(m); }
  // the fire: a bed of charcoal, glowing brighter as the bellows blow
  FG.fireC = V3(0, 0.8, 0.45); { const lumps = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.03, 0), new THREE.MeshStandardMaterial({ color: 0x1a1816, roughness: 0.9, emissive: 0xff5a10, emissiveIntensity: 0.4 }), 90); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), R2 = seeded(1285);
    for (let k = 0; k < 90; k++) { const a = R2() * 6.283, r = Math.sqrt(R2()) * 0.26; q.setFromEuler(new THREE.Euler(R2() * 3, R2() * 3, R2() * 3)); m4.compose(V3(Math.cos(a) * r, 0.78 + R2() * 0.05 + (0.26 - r) * 0.12, 0.45 + Math.sin(a) * r * 0.8), q, V3(1, 0.8, 1).multiplyScalar(0.7 + R2() * 0.6)); lumps.setMatrixAt(k, m4); } G.add(lumps); FG.coal = lumps;
    FG.glow = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 10), new THREE.MeshBasicMaterial({ color: 0xff7a20, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })); FG.glow.scale.y = 0.4; FG.glow.position.set(0, 0.8, 0.45); G.add(FG.glow);
    FG.light = new THREE.PointLight(0xff8a3a, 2, 6, 1.5); FG.light.position.set(0, 1.0, 0.6); G.add(FG.light); }
  // the bellows: a great leather bellows on a frame beside the hearth, its nozzle through the hearth's side into the fire (the tuyere); a pole works it
  { const bg = new THREE.Group(); bg.position.set(-1.05, 0.55, 0.5); G.add(bg); const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 3, 1), wood); bot.scale.set(1, 1, 2.2); bot.rotation.y = Math.PI / 2; bg.add(bot); const top = new THREE.Group(); top.position.set(0, 0.02, 0); bg.add(top); const tb = bot.clone(); tb.position.y = 0.18; top.add(tb); FG.bTop = top;
    const lth = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.17, 3, 1, true), leather); lth.scale.set(1, 1, 2.1); lth.rotation.y = Math.PI / 2; lth.position.y = 0.1; bg.add(lth); FG.bLeather = lth;
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.55, 8).rotateZ(Math.PI / 2), iron); noz.position.set(0.5, 0.18, -0.05); bg.add(noz);
    for (const [x, z] of [[-0.25, -0.35], [0.25, -0.35], [-0.25, 0.45], [0.25, 0.45]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 6), wood); p.position.set(x, -0.27, z); bg.add(p); }
    const post = cyl(wood, 0.05, 0.05, 1.5, -1.05, 0.75, 1.2, 8); FG.pole = new THREE.Group(); FG.pole.position.set(-1.05, 1.45, 1.2); G.add(FG.pole); const pm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 8).rotateX(Math.PI / 2).translate(0, 0, -0.15), wood); FG.pole.add(pm);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.7, 4), iron); chain.position.set(0, -0.35, -0.72); FG.pole.add(chain); FG.handle = V3(-1.05, 1.45, 1.65); post.visible = true; }
  // the anvil: an iron block anvil on an elm stump, its face 76 cm from the floor (the height of your knuckles)
  cyl(new THREE.MeshStandardMaterial({ map: MRH_M.oak.map, color: 0x6a5a48, roughness: 0.9 }), 0.22, 0.25, 0.55, 0.15, 0.275, 1.55, 16); box(iron, 0.22, 0.2, 0.14, 0.15, 0.65, 1.55); FG.face = { x: 0.15, z: 1.55, y: 0.76, hx: 0.15, hz: 0.075 }; box(new THREE.MeshStandardMaterial({ color: 0x5a5a5a, metalness: 0.8, roughness: 0.3 }), 0.30, 0.01, 0.15, 0.15, 0.755, 1.55); box(iron, 0.3, 0.06, 0.15, 0.15, 0.72, 1.55);
  // the slack tub of water, for cooling
  { const t = cyl(new THREE.MeshStandardMaterial({ map: MRH_M.plank.map, color: 0x6a5238, roughness: 0.9, side: THREE.DoubleSide }), 0.26, 0.22, 0.5, 0.85, 0.25, 1.2, 18); t.geometry = new THREE.CylinderGeometry(0.26, 0.22, 0.5, 18, 1, true); const w2 = cyl(new THREE.MeshStandardMaterial({ color: 0x2a3438, roughness: 0.1, metalness: 0.2 }), 0.25, 0.25, 0.01, 0.85, 0.44, 1.2, 18); FG.tub = { x: 0.85, z: 1.2, r: 0.25, y: 0.44 }; }
  // the rack on the wall: spare tongs and hammers on pegs, the tongs you use, and the masons' mould (a board template) for the cramp
  box(wood, 0.9, 0.12, 0.04, 1.15, 1.25, 0.04); for (let k = 0; k < 5; k++) cyl(wood, 0.012, 0.012, 0.1, 0.8 + k * 0.17, 1.22, 0.09, 6).rotation.x = Math.PI / 2;
  for (const x of [0.97, 1.31]) { const tg = fgTongs(iron); tg.position.set(x, 0.95, 0.1); tg.rotation.set(Math.PI / 2, 0, 0); G.add(tg); }
  FG.tongsRest = V3(0.8, 1.0, 0.12); FG.hammerRest = V3(0.42, 0.57, 1.55);
  { const c = document.createElement("canvas"); c.width = 256; c.height = 128; const g = c.getContext("2d"); g.fillStyle = "#c8a878"; g.fillRect(0, 0, 256, 128); g.strokeStyle = "#3a2a1a"; g.lineWidth = 5; g.beginPath(); g.moveTo(28, 92); g.lineTo(28, 46); g.lineTo(228, 46); g.lineTo(228, 92); g.stroke(); g.fillStyle = "#3a2a1a"; g.font = "16px Georgia"; g.fillText("crampo ferri · xij pollices", 56, 30); g.fillText("pro novo opere", 80, 118);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.21), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); m.position.set(1.25, 1.55, 0.03); G.add(m); FG.mould = V3(1.25, 1.55, 0.06); }
  // finished cramps in a pile on the floor by the rack, and a basket of charcoal
  FG.pile = new THREE.Group(); FG.pile.position.set(1.15, 0.02, 0.3); G.add(FG.pile); for (let k = 0; k < FG.made; k++) fgPileAdd(k);
  { const b = cyl(new THREE.MeshStandardMaterial({ color: 0x7a6040, roughness: 1 }), 0.2, 0.16, 0.3, -0.55, 0.15, 1.15, 12); for (let k = 0; k < 14; k++) { const l = new THREE.Mesh(new THREE.DodecahedronGeometry(0.035, 0), new THREE.MeshStandardMaterial({ color: 0x151412, roughness: 0.9 })); l.position.set(-0.55 + (hash(k, 3) - 0.5) * 0.25, 0.31 + hash(k, 4) * 0.04, 1.15 + (hash(k, 5) - 0.5) * 0.25); G.add(l); } }
  // the tools you work with, and the bar
  FG.tongs = fgTongs(iron); G.add(FG.tongs); FG.hammer = fgHammer(iron); G.add(FG.hammer);
  if (!FG.bar || FG.rebuildBar) { FG.bar = fgNewBar(); FG.rebuildBar = false; } FG.barG = new THREE.Group(); G.add(FG.barG); fgBarMeshes(); if (!FG.bar.held && !FG.bar.restQ) fgRest();
  // the master, and his words on a board beside him
  FG.master = personMesh(4242, "eng", "talk", -0.95, 0, 2.15, 0); G.add(FG.master);
  { const c = document.createElement("canvas"); c.width = 768; c.height = 400; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; FG.panel = { c, t, m: new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.323), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })) }; FG.panel.m.position.set(-0.95, 2.05, 2.15); G.add(FG.panel.m); }
  FG.ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.008, 6, 32), new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0.8, depthTest: false })); FG.ring.renderOrder = 60; G.add(FG.ring);
  FG.sparks = fgSparks(); G.add(FG.sparks.pts);
  fgPanel(); if (!FG.started) { FG.started = true; fgGoStep(0); } }
function fgTongs(mat) { const g = new THREE.Group(); for (const s of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.44, 6).rotateX(Math.PI / 2), mat); arm.position.set(s * 0.008, 0, -0.18); arm.rotation.y = s * 0.02; g.add(arm); const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, 0.06), mat); jaw.position.set(s * 0.012, 0, -0.42); g.add(jaw); } const piv = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 8).rotateZ(Math.PI / 2), mat); piv.position.z = -0.37; g.add(piv); return g; }
function fgHammer(mat) { const g = new THREE.Group(); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.016, 0.32, 8).rotateX(Math.PI / 2), MRH_M.oak); h.position.z = -0.12; g.add(h); const head = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.036), mat); head.position.set(0, -0.02, -0.27); g.add(head); const peen = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.02, 0.012), mat); peen.position.set(0, 0.04, -0.27); g.add(peen); return g; }
function fgPileAdd(k) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.012, 0.025), new THREE.MeshStandardMaterial({ color: 0x2a2826, metalness: 0.5, roughness: 0.6 })); m.position.set((k % 3) * 0.04 - 0.04, 0.01 + Math.floor(k / 3) * 0.013, (k % 3) * 0.03); m.rotation.y = (hash(k, 9) - 0.5) * 0.4; FG.pile.add(m); for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.04, 0.02), m.material); l.position.set(s * 0.145, -0.014, 0); m.add(l); } }

// ---------- the bar: five pieces (a leg and a third of the body at each end, the middle), each end with its own heat, point and bend ----------
function fgNewBar() { return { T: [25, 25, 25], taper: [0, 0], bend: [0, 0], burnt: [0, 0], held: null, end: 0, restP: null, restQ: null, len: FORGE_L }; }
function fgRest() { const b = FG.bar; b.held = null; b.restP = V3(0.25, 0.775 + FT / 2, 0.86); b.restQ = new THREE.Quaternion(); }
const LEG = 0.04;
function fgBarMeshes() { const g = FG.barG; for (const c of [...g.children]) { g.remove(c); c.geometry?.dispose(); } const b = FG.bar, L = b.len, body = L - 2 * LEG; FG.barParts = [];
  const mk = (len, zone, taper = 0) => { const geo = new THREE.BoxGeometry(len, FT, FW); if (taper > 0) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / len + 0.5, k = 1 - 0.6 * taper * x; p.setY(i, p.getY(i) * k); p.setZ(i, p.getZ(i) * k); } geo.computeVertexNormals(); } const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x2e2c2a, metalness: 0.45, roughness: 0.6, emissive: 0x000000 })); m.userData.zone = zone; return m; };
  // the body: three thirds; the legs hinge at the body's ends and turn down (toward the bar's -y) as they are bent
  for (let k = 0; k < 3; k++) { const m = mk(body / 3, k); m.position.x = -body / 2 + body / 6 + k * body / 3; g.add(m); FG.barParts.push(m); }
  for (const e of [0, 1]) { const piv = new THREE.Group(), s = e ? 1 : -1; piv.position.x = s * body / 2; g.add(piv); const len = LEG + 0.012 * b.taper[e], m = mk(len, e ? 2 : 0, b.taper[e]); m.position.x = s * len / 2; if (!e) m.rotation.y = Math.PI; piv.add(m); piv.rotation.z = s * -b.bend[e] * Math.PI / 2; FG.barParts.push(m); b["piv" + e] = piv; } }
// where the bar's ends and zones are (in the forge's frame), from its pose
function fgBarPose() { const b = FG.bar; return { p: FG.barG.position, q: FG.barG.quaternion }; }
function fgZoneP(z) { const body = FG.bar.len - 2 * LEG, x = z === 0 ? -body / 2 + 0.02 : z === 2 ? body / 2 - 0.02 : 0; return V3(x, 0, 0).applyQuaternion(FG.barG.quaternion).add(FG.barG.position); }
function fgEndP(e) { const b = FG.bar, body = b.len - 2 * LEG, s = e ? 1 : -1, a = b.bend[e] * Math.PI / 2, tip = V3(s * (body / 2 + LEG * Math.cos(a)), -LEG * Math.sin(a), 0); return tip.applyQuaternion(FG.barG.quaternion).add(FG.barG.position); }
// the colour of hot iron: dull red from about 600 °C, cherry, orange, yellow, white past 1,250 °C
function heatColor(T, out) { const k = clampN((T - 520) / 780, 0, 1); out.setRGB(Math.min(1, k * 2.2), Math.max(0, (k - 0.3) * 1.4), Math.max(0, (k - 0.75) * 3.2)); return k; }
const _hc = new THREE.Color();
function fgBarLook() { const b = FG.bar; for (const m of FG.barParts) { const k = heatColor(b.T[m.userData.zone], _hc); m.material.emissive.copy(_hc); m.material.emissiveIntensity = 0.4 + 2.2 * k * k; } }

// ---------- hands: the left holds the tongs (grip) and closes them on the bar (trigger); the right takes the hammer or the bellows pole (grip) ----------
function fgHands() { const out = { L: null, R: null }; if (FG.sim) { for (const h of ["L", "R"]) if (FG.sim[h]) out[h] = FG.sim[h]; return out; } if (!renderer.xr.isPresenting) return out;
  for (const g of FG_GRIPS) { const src = g.userData.fgSrc; if (!src || !src.gamepad || !src.handedness) continue; const p = FG.G.worldToLocal(g.getWorldPosition(V3())), q = FG.G.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(g.getWorldQuaternion(new THREE.Quaternion()));
    out[src.handedness === "left" ? "L" : "R"] = { p, q, grip: !!src.gamepad.buttons[1]?.pressed, trig: !!src.gamepad.buttons[0]?.pressed }; } return out; }
const FG_GRIPS = [0, 1].map(i => { const g = renderer.xr.getControllerGrip(i); g.addEventListener("connected", e => g.userData.fgSrc = e.data); g.addEventListener("disconnected", () => g.userData.fgSrc = null); return g; });
const _hv = V3(), _q3 = new THREE.Quaternion();
function forgeStep(dt) { if (!FG.G || MRH.mode !== "inside") return; FG.t = (FG.t || 0) + dt; const H = fgHands(), b = FG.bar, now = FG.t, HL = FG.hands.L, HR = FG.hands.R;
  // the left hand: tongs
  if (H.L) { if (H.L.grip && !HL.held && H.L.p.distanceTo(FG.tongsRest) < 0.25) { HL.held = "tongs"; if (FG.step === 1) fgSay("Now close them on the end of the bar (left trigger) and lift it.", true); }
    if (!H.L.grip && HL.held === "tongs") { HL.held = null; if (b.held === "tongs") fgDrop(); }
    if (HL.held === "tongs") { FG.tongs.position.copy(H.L.p); FG.tongs.quaternion.copy(H.L.q); const jaw = V3(0, 0, -0.44).applyQuaternion(H.L.q).add(H.L.p), fwd = V3(0, 0, -1).applyQuaternion(H.L.q);
      if (H.L.trig && !HL.trig && b.held !== "tongs") { for (const e of [0, 1]) if (fgEndP(e).distanceTo(jaw) < 0.08) { b.held = "tongs"; b.end = e; break; } if (b.held === "tongs" && FG.step === 1) fgGoStep(2); if (b.held === "tongs" && FG.step === 5 && b.end === FG.workEnd) fgGoStep(6); }
      if (!H.L.trig && HL.trig && b.held === "tongs") fgDrop();
      if (b.held === "tongs") { const body = b.len - 2 * LEG, s = b.end ? 1 : -1, a = b.bend[b.end] * Math.PI / 2, legX = LEG * Math.cos(a);
        const xAxis = b.end ? fwd.clone().negate() : fwd.clone(), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, V3(0, 1, 0).applyQuaternion(H.L.q).projectOnPlane(xAxis).normalize(), V3().crossVectors(xAxis, V3(0, 1, 0).applyQuaternion(H.L.q).projectOnPlane(xAxis).normalize())));
        FG.barG.quaternion.copy(q); FG.barG.position.copy(jaw).addScaledVector(xAxis, -s * (body / 2 + legX)); } }
    else { FG.tongs.position.copy(FG.tongsRest); FG.tongs.rotation.set(Math.PI / 2, 0, 0); }
    HL.trig = H.L.trig; } else if (HL.held !== "tongs") { FG.tongs.position.copy(FG.tongsRest); FG.tongs.rotation.set(Math.PI / 2, 0, 0); }
  if (b.held !== "tongs" && b.restP) { FG.barG.position.copy(b.restP); FG.barG.quaternion.copy(b.restQ); }
  // the right hand: the hammer or the bellows pole
  let head = null; if (H.R) { if (H.R.grip && !HR.held) { if (H.R.p.distanceTo(FG.hammerRest) < 0.22) HR.held = "hammer"; else if (H.R.p.distanceTo(FG.handle) < 0.25) { HR.held = "pole"; FG.pumpY = H.R.p.y; } else if (!HR.warned && fgNearHot(H.R.p)) { HR.warned = now; fgSay("Never with your bare hand! It's hot enough to take the skin off: tongs in your left hand, always.", true); } }
    if (!H.R.grip && HR.held) HR.held = null; if (HR.warned && now - HR.warned > 6) HR.warned = 0;
    if (HR.held === "hammer") { FG.hammer.position.copy(H.R.p); FG.hammer.quaternion.copy(H.R.q); head = V3(0, -0.075, -0.27).applyQuaternion(H.R.q).add(H.R.p); }
    if (HR.held === "pole") { const y = clampN(H.R.p.y, 0.95, 1.5), dy = y - (FG.pumpY ?? y); if (dy < 0) FG.air = Math.min(1, FG.air - dy * 0.9); FG.pumpY = y; FG.poleY = y; } }
  if (HR.held !== "hammer") { FG.hammer.position.copy(FG.hammerRest); FG.hammer.rotation.set(-Math.PI / 2, 0, Math.PI / 2); FG.prevHead = null; }
  if (HR.held !== "pole") FG.poleY = lerpN(FG.poleY ?? 1.45, 1.45, Math.min(1, dt * 3));
  FG.pole.rotation.x = (1.45 - FG.poleY) * 1.0; FG.bTop.position.y = 0.02 + (FG.poleY - 0.95) / 0.5 * 0.0; FG.bTop.rotation.x = 0; FG.bLeather.scale.y = 0.5 + 0.5 * (FG.poleY - 0.95) / 0.5;
  // the fire: the blast dies away in a few seconds without the bellows
  FG.air *= Math.exp(-dt / 4); const fire = 0.25 + 0.75 * FG.air; FG.glow.material.opacity = 0.25 + 0.6 * fire; FG.glow.scale.set(1 + 0.3 * fire, 0.35 + 0.25 * fire, 1 + 0.3 * fire); FG.light.intensity = 1.2 + 4 * fire + 0.4 * Math.sin(now * 23); FG.coal.material.emissiveIntensity = 0.3 + 1.6 * fire;
  // heat: what lies in the fire's heart heats toward the fire's heat; out of it, iron cools; in the tub, fast
  const Tf = 700 + 700 * FG.air; let inTub = 0; for (let z = 0; z < 3; z++) { const p = fgZoneP(z), fd = Math.hypot(p.x - FG.fireC.x, (p.z - FG.fireC.z) * 0.8), inFire = fd < 0.2 && p.y > 0.72 && p.y < 0.98, tub = Math.hypot(p.x - FG.tub.x, p.z - FG.tub.z) < FG.tub.r && p.y < FG.tub.y + 0.02 && p.y > 0.05;
    if (inFire) b.T[z] += (Tf - b.T[z]) * (1 - Math.exp(-dt * 0.13)); else if (tub) { b.T[z] += (20 - b.T[z]) * (1 - Math.exp(-dt * 2.5)); inTub++; } else b.T[z] += (20 - b.T[z]) * (1 - Math.exp(-dt * 0.028));
    if (b.T[z] > 1300) FG.burnT[z] += dt; else FG.burnT[z] = Math.max(0, FG.burnT[z] - dt);
    if (b.T[z] > 1250 && inFire && now - (FG.hotWarn || 0) > 6) { FG.hotWarn = now; fgSay("Watch it, that's a white heat! Out of the fire, or it'll burn.", true); }
    if (FG.burnT[z] > 2.5 && z !== 1) { const e = z === 0 ? 0 : 1; FG.burnT[z] = 0; b.burnt[e]++; b.taper[e] = Math.max(0, b.taper[e] - 0.5); b.len -= 0.012; fgBarMeshes(); fgSparkBurst(p, 60, 1.6); fgSay("Out! It's throwing sparks: you've burnt it, and burnt iron crumbles to nothing. I'll cut the burnt end back with the chisel, and you go on: but not so long in the fire.", true); } }
  b.T[1] += ((b.T[0] + b.T[2]) / 2 - b.T[1]) * (1 - Math.exp(-dt * 0.02));
  if (inTub && b.T.some(T => T > 300) && now - (FG.hissT || 0) > 0.8) { FG.hissT = now; fgSparkBurst(fgZoneP(1), 12, 0.3, 0xdddddd); }
  fgBarLook();
  // the hammer: a blow is the head moving down fast where it meets the bar
  if (head) { const prev = FG.prevHead; FG.prevHead = head.clone(); if (prev && dt > 0) { const vy = (head.y - prev.y) / dt; if (vy < -0.8 && now - FG.lastBlow > 0.15) fgTryBlow(head, prev, -vy, now); } }
  // the steps that finish on their own: the fire bright, the heat reached, the cramp held to the mould, cooled
  const st = STEPS[FG.step].id, endHot = e => b.T[e ? 2 : 0];
  if (st === "fire" && FG.air > 0.8) fgGoStep(1);
  if ((st === "heatA" || st === "heatB") && b.held !== null) { const e = st === "heatA" ? 1 - b.end : 1 - b.end; if (endHot(e) >= 1000) fgGoStep(st === "heatA" ? 3 : 7); else if (FG.air < 0.25 && fgInFire(e) && now - (FG.airHint || 0) > 9) { FG.airHint = now; fgSay("Keep the bellows going: without the blast, charcoal only smoulders.", true); } }
  if ((st === "heatA" || st === "heatB") && b.held === null && b.restP) { const e = 1 - b.end; if (fgInFire(e) && endHot(e) >= 1000) fgGoStep(st === "heatA" ? 3 : 7); }
  if ((st === "drawA" || st === "bendA" || st === "drawB" || st === "bendB") && now - (FG.coolHint || 0) > 10) { const e = 1 - b.end; if (endHot(e) < 780 && endHot(e) > 300) { FG.coolHint = now; fgSay("It's losing its heat: back in the fire before you strike again. Never hammer it below a red heat.", true); } }
  if (st === "check" && !FG.checking && FG.barG.position.distanceTo(FG.mould) < 0.3) { FG.checking = FG.t + 2.5; fgSay("Let's see... the legs fall right in the sinkings. Well made.", true); }
  if (FG.checking && FG.t > FG.checking) { FG.checking = false; fgGoStep(11); }
  if (st === "cool" && b.T.every(T => T < 120)) { FG.made++; fgPileAdd(FG.made - 1); FG.rebuildBar = false; FG.bar = fgNewBar(); fgRest(); fgBarMeshes(); FG.step = 12; fgSay(STEPS[12].text + ` (${FG.made} made.)`, true); }
  if (st === "done" && FG.bar.held === "tongs") fgGoStep(2);
  // the master turns to you; the ring shows where to look
  { const cam = FG.G.worldToLocal(camera.getWorldPosition(V3())); const a = Math.atan2(cam.x - FG.master.position.x, cam.z - FG.master.position.z); FG.master.rotation.y += (a - FG.master.rotation.y) * Math.min(1, dt * 3); FG.panel.m.lookAt(FG.G.localToWorld(cam.clone().setY(FG.panel.m.position.y + 0.0))); }
  const tgt = { fire: FG.handle, take: HL.held ? (FG.bar.restP || FG.barG.position) : FG.tongsRest, heatA: FG.fireC, heatB: FG.fireC, drawA: V3(FG.face.x, FG.face.y, FG.face.z), drawB: V3(FG.face.x, FG.face.y, FG.face.z), bendA: V3(FG.face.x + FG.face.hx, FG.face.y, FG.face.z), bendB: V3(FG.face.x + FG.face.hx, FG.face.y, FG.face.z), regrip: V3(FG.face.x, FG.face.y, FG.face.z), true: V3(FG.face.x, FG.face.y, FG.face.z), check: FG.mould, cool: V3(FG.tub.x, FG.tub.y, FG.tub.z), done: FG.bar.restP || FG.barG.position }[STEPS[Math.floor(FG.step)]?.id];
  FG.ring.visible = !!tgt; if (tgt) { FG.ring.position.copy(tgt).add(V3(0, 0.03, 0)); FG.ring.rotation.x = Math.PI / 2; FG.ring.scale.setScalar(1 + 0.15 * Math.sin(now * 5)); }
  fgSparksStep(dt); }
function fgInFire(z) { const p = fgZoneP(z ? 2 : 0); return Math.hypot(p.x - FG.fireC.x, (p.z - FG.fireC.z) * 0.8) < 0.2 && p.y > 0.72 && p.y < 0.98; }
function fgNearHot(p) { const b = FG.bar; for (let z = 0; z < 3; z++) if (b.T[z] > 120 && fgZoneP(z).distanceTo(p) < 0.12) return true; return false; }
// letting go of the bar: it stays where it lies if something holds it up (the fire, the anvil, the hearth, the tub); otherwise it falls to the floor
function fgDrop() { const b = FG.bar; b.held = null; const p = FG.barG.position.clone(), q = FG.barG.quaternion.clone(), x = V3(1, 0, 0).applyQuaternion(q).setY(0).normalize(), flat = new THREE.Quaternion().setFromUnitVectors(V3(1, 0, 0), x.lengthSq() > 0.1 ? x : V3(1, 0, 0));
  const F2 = FG.face, onFace = Math.abs(p.x - F2.x) < F2.hx + 0.15 && Math.abs(p.z - F2.z) < F2.hz + 0.1 && p.y > F2.y - 0.05 && p.y < F2.y + 0.15, onHearth = Math.abs(p.x) < 0.55 && Math.abs(p.z - 0.5) < 0.45 && p.y > 0.7 && p.y < 1.1, inTub = Math.hypot(p.x - FG.tub.x, p.z - FG.tub.z) < FG.tub.r + 0.1 && p.y < 0.9;
  if (onFace) { p.y = F2.y + FT / 2 + 0.005; b.restQ = flat; } else if (onHearth) { p.y = Math.max(0.79, Math.min(p.y, 0.85)); b.restQ = flat; } else if (inTub) { p.set(FG.tub.x, 0.3, FG.tub.z); b.restQ = flat; } else { p.y = 0.015 + FT / 2; b.restQ = flat; fgSay("Don't leave hot iron lying on the floor: someone will tread on it. Pick it up with the tongs.", true); }
  b.restP = p; if (STEPS[Math.floor(FG.step)]?.id === "regrip" && onFace) fgSay("Good. Now take it up by the bent end.", true); }
// a blow: where it lands on the bar, whether the anvil is under it, and whether the iron is hot enough
function fgTryBlow(head, prev, speed, now) { const b = FG.bar, F2 = FG.face; FG.lastBlow = now; let best = null, bd = 0.05;
  const pts = [fgEndP(0), fgZoneP(0), fgZoneP(1), fgZoneP(2), fgEndP(1)]; for (let i = 0; i < 4; i++) { const a = pts[i], c = pts[i + 1], ab = c.clone().sub(a), t = clampN(head.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1), q = a.clone().addScaledVector(ab, t), d = q.distanceTo(head); if (d < bd) { bd = d; best = { q, seg: i, t, u: (i + t) / 4 }; } }
  const onFaceXZ = p => Math.abs(p.x - F2.x) < F2.hx + 0.01 && Math.abs(p.z - F2.z) < F2.hz + 0.01;
  if (!best) { if (onFaceXZ(head) && Math.abs(head.y - F2.y) < 0.04) { fgClang(0.6); if (now - (FG.bareT || 0) > 5) { FG.bareT = now; fgSay("Mind the face! Don't strike the bare anvil: it marks the face, and the hammer can jump back at you.", true); } } return; }
  const zone = best.u < 0.3 ? 0 : best.u > 0.7 ? 2 : 1, e = zone === 0 ? 0 : zone === 2 ? 1 : -1, T = b.T[zone], st = STEPS[Math.floor(FG.step)]?.id, P2 = best.q, supported = onFaceXZ(P2) && P2.y < F2.y + 0.05 && P2.y > F2.y - 0.03;
  const tipOut = e >= 0 && !onFaceXZ(fgEndP(e)) && pts.some(p => onFaceXZ(p) && Math.abs(p.y - F2.y) < 0.05) && P2.distanceTo(V3(clampN(P2.x, F2.x - F2.hx, F2.x + F2.hx), F2.y, clampN(P2.z, F2.z - F2.hz, F2.z + F2.hz))) < 0.07, overEdge = tipOut || !onFaceXZ(P2) && Math.abs(P2.z - F2.z) < F2.hz + 0.03 && Math.abs(P2.x - F2.x) < F2.hx + 0.1 && P2.y < F2.y + 0.06 && pts.some(p => onFaceXZ(p) && Math.abs(p.y - F2.y) < 0.05);
  fgClang(supported ? 1 : 0.5); if (!supported && !overEdge) { fgSay("Rest the iron on the anvil before you strike: hit it in the air and you only jar your arm.", true); return; }
  if (T < 760 && !(st === "true" && zone === 1)) { FG.coldN++; fgSay(FG.coldN > 2 ? "Stop! You'll split it. Below a red heat wrought iron cracks along its grain: back in the fire with it." : "Too cold: it's gone below a red heat. Back in the fire.", true); return; }
  fgSparkBurst(P2, T > 1100 ? 14 : 6, 0.8); FG.coldN = 0;
  // drawing a point: blows on the end lying flat on the face; the master watches that you turn it between blows
  if ((st === "drawA" || st === "drawB") && supported && e === 1 - b.end) { const ydir = V3(0, 1, 0).applyQuaternion(FG.barG.quaternion); if (FG.lastRoll && Math.abs(ydir.dot(FG.lastRoll)) > 0.7) FG.flatN++; else FG.flatN = 0; FG.lastRoll = ydir;
    if (FG.flatN >= 3) { FG.flatN = 0; fgSay("Turn it! A quarter turn between blows (roll your left wrist), or the point spreads flat and wide like a spoon.", true); }
    b.taper[e] = Math.min(1, b.taper[e] + 0.065 * clampN(speed / 2, 0.6, 1.4)); fgBarMeshes(); if (b.taper[e] >= 1) fgGoStep(st === "drawA" ? 4 : 8); return; }
  // bending: a blow on the end hanging over the edge
  if ((st === "bendA" || st === "bendB") && overEdge && e === 1 - b.end) { const down = V3(0, -1, 0).applyQuaternion(FG.barG.quaternion); if (st === "bendB" && down.y > -0.3) { fgSay("Turn it over: the first leg must point down, so both legs turn down the same side.", true); return; }
    b.bend[e] = Math.min(1, b.bend[e] + 0.18 * clampN(speed / 2, 0.6, 1.4)); fgBarMeshes(); if (b.bend[e] >= 1) fgGoStep(st === "bendA" ? 5 : 9); return; }
  if ((st === "drawA" || st === "drawB") && overEdge) { fgSay("Not over the edge yet: first lay the end flat on the face and draw it to a point. Then we bend it.", true); return; }
  if ((st === "bendA" || st === "bendB") && supported && e === 1 - b.end) { fgSay("Further out: hang the end over the anvil's edge, a thumb's length past it, and strike down on what hangs over.", true); return; }
  if (st === "true" && supported && zone === 1) { FG.trueN = (FG.trueN || 0) + 1; if (FG.trueN >= 3) { FG.trueN = 0; fgGoStep(10); } return; }
  if (e >= 0 && e === b.end && (st === "drawA" || st === "drawB" || st === "bendA" || st === "bendB")) { fgSay("That's the end in the tongs: work the other end, the hot one.", true); return; } }
// sparks and scale flying from the hammer, and from burning iron
function fgSparks() { const N = 200, pos = new Float32Array(N * 3), g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffb040, size: 0.012, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); pts.frustumCulled = false; return { pts, v: new Float32Array(N * 3), life: new Float32Array(N), n: N, i: 0 }; }
function fgSparkBurst(p, n, sp, col) { const S = FG.sparks; if (!S) return; if (col) S.pts.material.color.setHex(col); else S.pts.material.color.setHex(0xffb040); const P = S.pts.geometry.attributes.position.array; for (let k = 0; k < n; k++) { const i = S.i++ % S.n; P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z; const a = Math.random() * 6.283; S.v[i * 3] = Math.cos(a) * sp * Math.random(); S.v[i * 3 + 1] = sp * (0.3 + Math.random()); S.v[i * 3 + 2] = Math.sin(a) * sp * Math.random(); S.life[i] = 0.4 + Math.random() * 0.5; } }
function fgSparksStep(dt) { const S = FG.sparks; if (!S) return; const P = S.pts.geometry.attributes.position.array; for (let i = 0; i < S.n; i++) { if (S.life[i] <= 0) { P[i * 3 + 1] = -10; continue; } S.life[i] -= dt; S.v[i * 3 + 1] -= 9.8 * dt; for (let k = 0; k < 3; k++) P[i * 3 + k] += S.v[i * 3 + k] * dt; } S.pts.geometry.attributes.position.needsUpdate = true; }
// the ring of the hammer on iron
let FG_AC = null; function fgClang(k) { try { FG_AC ||= new (window.AudioContext || window.webkitAudioContext)(); const t = FG_AC.currentTime; for (const [f, a] of [[1240, 0.25], [2630, 0.12], [3900, 0.06]]) { const o = FG_AC.createOscillator(), g = FG_AC.createGain(); o.frequency.value = f * (0.97 + Math.random() * 0.06); g.gain.setValueAtTime(a * k, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.35 + 0.2 * k); o.connect(g); g.connect(FG_AC.destination); o.start(t); o.stop(t + 0.6); } } catch (e) {} }
// the board beside the master: the step, what to do, and how hot the iron is
function fgPanel() { if (!FG.panel) return; const g = FG.panel.c.getContext("2d"), W = 768, H = 400, i = Math.floor(FG.step), S = STEPS[i]; g.clearRect(0, 0, W, H); g.fillStyle = "rgba(34,26,18,0.9)"; g.beginPath(); g.roundRect(0, 0, W, H, 20); g.fill();
  g.fillStyle = "#f0d890"; g.font = "bold 30px Georgia"; g.fillText(`Walter the smith · step ${Math.min(i + 1, 12)} of 12${FG.made ? ` · cramps made: ${FG.made}` : ""}`, 22, 44); g.fillStyle = "#f4ead8"; g.font = "26px Georgia"; let line = "", y = 90; for (const w of (FG.said || S.text).split(" ")) { if (g.measureText(line + w).width > W - 44) { g.fillText(line, 22, y); line = ""; y += 33; } line += w + " "; } g.fillText(line, 22, y);
  const T = Math.max(...FG.bar.T), k = heatColor(T, _hc); g.fillStyle = "#a89878"; g.font = "22px Georgia"; g.fillText("The iron:", 22, H - 26); g.fillStyle = `rgb(${Math.round(60 + 195 * Math.min(1, _hc.r))},${Math.round(50 + 205 * Math.min(1, _hc.g))},${Math.round(45 + 210 * Math.min(1, _hc.b))})`; g.fillRect(130, H - 46, 200, 26);
  g.fillStyle = "#f4ead8"; g.fillText(T < 520 ? "black (cold)" : T < 700 ? "dull red: too cold to work" : T < 850 ? "cherry red: just workable" : T < 1000 ? "orange" : T < 1250 ? "bright orange-yellow: right" : "white: burning!", 345, H - 26); FG.panel.t.needsUpdate = true; }
setInterval(() => { if (FG.panel && MRH.on) fgPanel(); }, 500);
// on a screen: start by the smithy's door, looking at it across the waterside
if (FORGE && FORGE_H) teleport(FORGE_H.door[0] + FORGE_H.out[0] * 9, FORGE_H.door[1] + FORGE_H.out[1] * 9, FORGE_H.door[0], FORGE_H.door[1]);
