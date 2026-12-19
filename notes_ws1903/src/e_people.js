
DIAG.stage("dressing the players");
// ---------- the players and umpires ----------
// Boston at home in white, "BOSTON" arched in blue across the chest, red stockings; Pittsburgh in road grey with blue trim and blue stockings.
// Gloves were small then, the catcher's mitt a round pillow; catchers wore a wire mask and a chest protector; the umpires wore dark blue suits.
const TEAM = { BOS: { shirt: 0xf2f0e8, trim: 0x2a3a7a, sock: 0xb02a2a, cap: 0xf2f0e8, word: "BOSTON" }, PIT: { shirt: 0x9a9a96, trim: 0x22305a, sock: 0x22305a, cap: 0x22305a, word: "" }, UMP: { shirt: 0x1e2234, trim: 0x1e2234, sock: 0x1a1a1a, cap: 0x1e2234, word: "" } };
function chestTex(word, col) { return tex(256, 128, (g, w, h) => { g.fillStyle = "#" + new THREE.Color(col).getHexString(); g.fillRect(0, 0, w, h); if (!word) return; g.fillStyle = "#2a3a7a"; g.font = "bold 30px " + F_UI; g.textAlign = "center"; const n = word.length; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 0.16; g.save(); g.translate(w / 2 + Math.sin(a) * 160, 104 - Math.cos(a) * 60); g.rotate(a); g.fillText(word[i], 0, 0); g.restore(); } }); }
const SKIN = M(0xd8a888, { roughness: 0.7 });
function makePerson(team, name, role) { const T = TEAM[team], G = new THREE.Group(), shirt = M(T.shirt, { roughness: 0.95 }), pant = M(T.shirt, { roughness: 0.95 }), sock = M(T.sock), shoe = M(0x161412, { roughness: 0.6 }), cap = M(T.cap), trim = M(T.trim), hair = M(0x3a2a1e), dark = M(0x1a1410);
  const part = (geo, mat, x, y, z, P = G) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = !IS_HEADSET; P.add(m); return m; }, cap2 = (r, len) => new THREE.CapsuleGeometry(r, len, 4, 10);
  const hips = new THREE.Group(); hips.position.y = 0.92; G.add(hips); const torso = new THREE.Group(); hips.add(torso);
  // the shirt: a loose flannel shirt with a turned collar and long sleeves, belted at the waist
  part(cap2(0.16, 0.3).scale(1.18, 1, 0.78), shirt, 0, 0.32, 0, torso); part(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 16).scale(1.1, 1, 0.8), dark, 0, 0.03, 0, torso); part(new THREE.CylinderGeometry(0.06, 0.08, 0.06, 12), trim, 0, 0.6, 0, torso);
  if (T.word) { const lt = part(new THREE.PlaneGeometry(0.3, 0.075), new THREE.MeshStandardMaterial({ map: wordTex(T.word), transparent: true, roughness: 0.9 }), 0, 0.43, -0.128, torso); lt.rotation.y = Math.PI; }
  const neck = part(new THREE.CylinderGeometry(0.048, 0.052, 0.09, 10), SKIN, 0, 0.64, 0, torso);
  const head = new THREE.Group(); head.position.y = 0.7; torso.add(head); part(new THREE.SphereGeometry(0.1, 16, 12).scale(0.9, 1.1, 0.98), SKIN, 0, 0.06, 0, head);
  for (const sx of [-1, 1]) { part(new THREE.SphereGeometry(0.022, 8, 6).scale(0.6, 1, 1), SKIN, sx * 0.09, 0.05, 0.005, head); part(new THREE.SphereGeometry(0.011, 6, 5), dark, sx * 0.034, 0.075, -0.088, head); part(new THREE.BoxGeometry(0.03, 0.006, 0.01), hair, sx * 0.034, 0.095, -0.09, head); }
  part(new THREE.BoxGeometry(0.022, 0.04, 0.03), SKIN, 0, 0.05, -0.1, head); part(new THREE.SphereGeometry(0.098, 12, 8, 0, Math.PI * 2, Math.PI * 0.3, Math.PI * 0.45), hair, 0, 0.06, 0.012, head);
  if (team === "UMP") { part(new THREE.CylinderGeometry(0.1, 0.106, 0.07, 14), cap, 0, 0.15, 0, head); part(new THREE.BoxGeometry(0.15, 0.01, 0.07), cap, 0, 0.12, -0.11, head); }
  else { part(new THREE.SphereGeometry(0.106, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 1.02), cap, 0, 0.115, 0, head); part(new THREE.CylinderGeometry(0.075, 0.075, 0.01, 14, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 0.8), cap, 0, 0.12, -0.075, head); }
  // arms: upper arm and forearm the same length, so the hands can be placed by inverse kinematics; sleeves to the wrist
  const A = 0.27, limb = (P, x, y, len, r, mat, mat2) => { const j = new THREE.Group(); j.position.set(x, y, 0); P.add(j); part(cap2(r, len - r), mat, 0, -len / 2, 0, j); const j2 = new THREE.Group(); j2.position.y = -len; j.add(j2); part(cap2(r * 0.85, len - r), mat2 || mat, 0, -len / 2, 0, j2); return [j, j2]; };
  const [aL, eL] = limb(torso, -0.21, 0.53, A, 0.052, shirt), [aR, eR] = limb(torso, 0.21, 0.53, A, 0.052, shirt); for (const j of [aL, aR]) part(new THREE.SphereGeometry(0.066, 10, 8), shirt, 0, 0, 0, j); for (const j of [eL, eR]) part(new THREE.SphereGeometry(0.046, 8, 6), shirt, 0, 0, 0, j);
  part(cap2(0.11, 0.12).rotateZ(Math.PI / 2).scale(1, 1, 0.85), pant, 0, -0.04, 0, hips);
  // legs: baggy knickers bloused at the knee, then stockings and high shoes
  const [lL, kL] = limb(hips, -0.095, -0.02, 0.44, 0.085, pant, sock), [lR, kR] = limb(hips, 0.095, -0.02, 0.44, 0.085, pant, sock);
  for (const k of [kL, kR]) { part(new THREE.SphereGeometry(0.088, 10, 8).scale(1, 0.75, 1), pant, 0, -0.02, 0, k); k.children[0].scale.set(0.72, 1, 0.72); part(new THREE.BoxGeometry(0.095, 0.08, 0.26), shoe, 0, -0.46, -0.05, k); part(new THREE.BoxGeometry(0.1, 0.02, 0.27), dark, 0, -0.5, -0.05, k); }
  const handL = new THREE.Group(); handL.position.y = -A; eL.add(handL); const handR = new THREE.Group(); handR.position.y = -A; eR.add(handR);
  part(new THREE.SphereGeometry(0.04, 8, 6).scale(1, 1.2, 0.7), SKIN, 0, -0.02, 0, handR); if (team === "UMP" || role === "PH" || role === "staff" || role === "vendor") part(new THREE.SphereGeometry(0.04, 8, 6).scale(1, 1.2, 0.7), SKIN, 0, -0.02, 0, handL);
  if (role === "C") { part(new THREE.SphereGeometry(0.13, 14, 10).scale(1, 1, 0.5), M(0x6a4428), 0, -0.04, -0.02, handL); part(new THREE.BoxGeometry(0.32, 0.42, 0.05), M(0x4a3e30), 0, 0.3, -0.13, torso); part(new THREE.BoxGeometry(0.19, 0.22, 0.1), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, wireframe: true }), 0, 0.07, -0.1, head); }
  else if (role === "1B") part(new THREE.BoxGeometry(0.13, 0.17, 0.06), M(0x7a5434), 0, -0.05, -0.01, handL);
  else if (team !== "UMP" && role !== "PH" && role !== "staff" && role !== "vendor") part(new THREE.BoxGeometry(0.1, 0.13, 0.05), M(0x8a6a44), 0, -0.04, -0.01, handL);
  if (team === "UMP" && role !== "staff" && role !== "vendor") part(new THREE.BoxGeometry(0.36, 0.2, 0.26), shirt, 0, -0.06, 0, torso);
  { let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 997; G.scale.setScalar(0.94 + (h % 100) / 100 * 0.12); }
  G.userData = { name, team, role }; scene.add(G); const P = { G, hips, torso, head, aL, eL, aR, eR, lL, kL, lR, kR, handL, handR, name, team, role, armA: A, armB: A };
  setPose(P, "ready"); return P; }
function wordTex(word) { return tex(256, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = "#2a3a7a"; g.font = "bold 34px " + F_UI; g.textAlign = "center"; const n = word.length; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 0.13; g.save(); g.translate(w / 2 + Math.sin(a) * 200, 230 - Math.cos(a) * 190); g.rotate(a); g.fillText(word[i], 0, 0); g.restore(); } }); }
// placing a hand exactly: two-bone inverse kinematics for an arm, with the elbow bending toward the pole direction
const _DOWN = V3(0, -1, 0);
function armIK(P, side, target, pole) { const sh = side === "L" ? P.aL : P.aR, el = side === "L" ? P.eL : P.eR, a = P.armA, b = P.armB; P.G.updateMatrixWorld(true);
  const tl = P.torso.worldToLocal(target.clone()), s0 = sh.position.clone(), d = tl.sub(s0); let dist = clampN(d.length(), 0.08, a + b - 0.003); d.normalize();
  const A2 = Math.acos(clampN((a * a + dist * dist - b * b) / (2 * a * dist), -1, 1)), pl = (pole || V3(side === "L" ? -0.6 : 0.6, -1, 0.3)).clone(), n = pl.sub(d.clone().multiplyScalar(pl.dot(d))).normalize();
  const u = d.clone().multiplyScalar(Math.cos(A2)).add(n.multiplyScalar(Math.sin(A2))); sh.quaternion.setFromUnitVectors(_DOWN, u);
  const elbow = s0.clone().addScaledVector(u, a), f = s0.clone().addScaledVector(d, dist).sub(elbow).normalize(); el.quaternion.setFromUnitVectors(_DOWN, f.applyQuaternion(sh.quaternion.clone().invert())); }
// joint angles: a thigh or arm swings forward with a positive angle; a knee bends with a negative one, an elbow with a positive one
function setPose(P, pose) { const z = (j, x, y = 0, zz = 0) => j.rotation.set(x, y, zz); z(P.torso, 0); z(P.aL, 0.08, 0, -0.1); z(P.aR, 0.08, 0, 0.1); z(P.eL, 0.15); z(P.eR, 0.15); z(P.lL, 0); z(P.lR, 0); z(P.kL, 0); z(P.kR, 0); P.hips.position.y = 0.92; P.hips.position.x = 0;
  if (pose === "ready") { z(P.torso, -0.35); P.hips.position.y = 0.84; z(P.lL, 0.4, 0, -0.12); z(P.lR, 0.4, 0, 0.12); z(P.kL, -0.7); z(P.kR, -0.7); z(P.aL, 0.7, 0, -0.15); z(P.aR, 0.6, 0, 0.15); z(P.eL, 0.6); z(P.eR, 0.6); }
  if (pose === "crouch") { P.hips.position.y = 0.5; z(P.torso, -0.25); z(P.lL, 1.5, 0, -0.35); z(P.lR, 1.5, 0, 0.35); z(P.kL, -2.1); z(P.kR, -2.1); z(P.aL, 1.1, 0, -0.2); z(P.eL, 0.4); z(P.aR, 0.5, 0, 0.2); z(P.eR, 1.2); }
  if (pose === "bat") { z(P.lL, 0.12, 0, -0.16); z(P.lR, -0.06, 0, 0.16); z(P.kL, -0.25); z(P.kR, -0.2); P.hips.position.y = 0.9; }
  if (pose === "sit") { P.hips.position.y = 0.48; z(P.lL, 1.55, 0, -0.06); z(P.lR, 1.55, 0, 0.06); z(P.kL, -1.55); z(P.kR, -1.55); z(P.aL, 0.35, 0, -0.1); z(P.aR, 0.35, 0, 0.1); z(P.eL, 1.0); z(P.eR, 1.0); }
  if (pose === "relax") { z(P.torso, -0.45); P.hips.position.y = 0.85; z(P.lL, 0.35, 0, -0.1); z(P.lR, 0.35, 0, 0.1); z(P.kL, -0.55); z(P.kR, -0.55); z(P.aL, 0.8, 0, -0.12); z(P.aR, 0.8, 0, 0.12); z(P.eL, 0.15); z(P.eR, 0.15); }
  if (pose === "stand") { z(P.aL, 0.04, 0, -0.08); z(P.aR, 0.04, 0, 0.08); z(P.eL, 0.12); z(P.eR, 0.12); } }
// the bat, a heavy ash bat of the time (they were thicker-handled than today's)
const BATG = new THREE.CylinderGeometry(0.033, 0.016, 0.86, 10).translate(0, 0.43, 0), BATM = M(0xc8a878, { roughness: 0.5 });
// the lineups (the official record)
const LINEUP = { PIT: [["Ginger Beaumont", "CF"], ["Fred Clarke", "LF"], ["Tommy Leach", "3B"], ["Honus Wagner", "SS"], ["Kitty Bransfield", "1B"], ["Claude Ritchey", "2B"], ["Jimmy Sebring", "RF"], ["Ed Phelps", "C"], ["Deacon Phillippe", "P"]],
  BOS: [["Patsy Dougherty", "LF"], ["Jimmy Collins", "3B"], ["Chick Stahl", "CF"], ["Buck Freeman", "RF"], ["Freddy Parent", "SS"], ["Candy LaChance", "1B"], ["Hobe Ferris", "2B"], ["Lou Criger", "C"], ["Cy Young", "P"]] };
const BIO = { "Cy Young": "Boston's pitcher, 36, already the winningest pitcher in baseball (28 wins this season; he'll finish his career with 511, still the record).", "Lou Criger": "Boston's catcher, Cy Young's favourite.", "Candy LaChance": "Boston's first baseman.", "Hobe Ferris": "Boston's second baseman.",
  "Jimmy Collins": "Boston's third baseman and manager, the best fielding third baseman of his day.", "Freddy Parent": "Boston's shortstop.", "Patsy Dougherty": "Boston's left fielder and leadoff man.", "Chick Stahl": "Boston's centre fielder.", "Buck Freeman": "Boston's right fielder, the American League's home-run leader this year with 13.",
  "Ginger Beaumont": "Pittsburgh's centre fielder and leadoff man, the National League's leader in hits this year (209).", "Fred Clarke": "Pittsburgh's left fielder and manager.", "Tommy Leach": "Pittsburgh's third baseman, small and fast.", "Honus Wagner": "Pittsburgh's shortstop, the National League batting champion this year (.355), already called the best player in the game.",
  "Kitty Bransfield": "Pittsburgh's first baseman.", "Claude Ritchey": "Pittsburgh's second baseman.", "Jimmy Sebring": "Pittsburgh's right fielder.", "Ed Phelps": "Pittsburgh's catcher.", "Deacon Phillippe": "Pittsburgh's pitcher, 25 wins this season.",
  "Jack O'Brien": "A Boston substitute; he will pinch-hit in the ninth.", "Duke Farrell": "Boston's veteran substitute catcher; he will pinch-hit in the ninth.", "Tommy Connolly": "The American League umpire, working behind the plate (two umpires for the whole game: one behind the plate, one on the bases).", "Hank O'Day": "The National League umpire, working the bases." };
const FIELDPOS = { P: PM.clone().add(V3(0, 0.3, 0)), C: V3(0, 0, 0.9), "1B": B1.clone().add(dir(D45 + 0.25).multiplyScalar(3)).add(V3(0, 0, -2)), "2B": B2.clone().add(V3(4, 0, 4)), SS: B2.clone().add(V3(-5, 0, 5)), "3B": B3.clone().add(V3(1.5, 0, -1.5)), LF: dir(-0.45).multiplyScalar(76), CF: dir(0).multiplyScalar(90), RF: dir(0.45).multiplyScalar(70) };
const PEOPLE = {};
function buildPlayers() { if (PEOPLE.built) return; Object.defineProperty(PEOPLE, "built", { value: true, enumerable: false }); const face = (P, x, z, tx, tz) => { P.G.position.set(x, floorAt(x, z), z); P.G.rotation.y = Math.atan2(-(tx - x), -(tz - z)); };
  for (const [name, pos] of LINEUP.BOS) { const P = makePerson("BOS", name, pos); PEOPLE[name] = P; const p = FIELDPOS[pos]; face(P, p.x, p.z, 0, 0); if (pos === "C") { setPose(P, "crouch"); face(P, 0, 0.9, 0, -10); } if (pos === "P") setPose(P, "stand"); }
  LINEUP.PIT.forEach(([name, pos], i) => { const P = makePerson("PIT", name, pos); PEOPLE[name] = P; if (i === 0) { P.G.position.set(0.9, 0, 0.1); P.G.rotation.y = Math.PI / 2; setPose(P, "bat"); const bat = new THREE.Mesh(BATG, BATM); bat.rotation.x = -2.2; P.handR.add(bat); }
    else { P.G.position.copy(benchSpot("PIT", i)); P.G.rotation.y = benchFace("PIT"); setPose(P, "sit"); } });
  for (const name of ["Jack O'Brien", "Duke Farrell"]) { const P = makePerson("BOS", name, "PH"); PEOPLE[name] = P; setPose(P, "sit"); }
  for (const [name, pos] of [["Tommy Connolly", "UMP_HP"], ["Hank O'Day", "UMP_B"]]) { const P = makePerson("UMP", name, pos); PEOPLE[name] = P; if (pos === "UMP_HP") { P.G.position.set(0.3, 0, 1.8); P.G.rotation.y = 0; setPose(P, "ready"); } else { const p = B1.clone().add(V3(3, 0, 3)); P.G.position.copy(p); P.G.rotation.y = Math.atan2(p.x, p.z); setPose(P, "ready"); } } }
