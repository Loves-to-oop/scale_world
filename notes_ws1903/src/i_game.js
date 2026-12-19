
// ---------- playing the game: everyone moves, the ball flies, the record decides what happens ----------
// Speeds are period-plausible: runners about 7.3 m/s, fielders 6-7 m/s, a pitch about 34 m/s (76 mph), a throw about 30 m/s.
// "Real time" keeps the game's real pace (it took 1 hour 55 minutes); "brisk" cuts the waits between pitches and batters.
const PACE = { real: { gap: 16, between: 24, change: 90 }, brisk: { gap: 3.2, between: 3, change: 6 } }; let paceKey = "real";
const POSN = { P: 1, C: 2, "1B": 3, "2B": 4, "3B": 5, SS: 6, LF: 7, CF: 8, RF: 9 }, NPOS = Object.fromEntries(Object.entries(POSN).map(([k, v]) => [v, k]));
const BP = k => k === 0 || k === 4 ? V3(0, 0, 0) : [null, B1, B2, B3][k], BATTERS_BOX = lefty => V3(lefty ? 0.95 : -0.95, 0, 0.05);
const BALL = new THREE.Mesh(new THREE.SphereGeometry(0.037, 12, 10), M(0xf4f0e4, { roughness: 0.6, emissive: 0x555550 }));
// a faint trail behind the ball in flight, so your eye can follow it (a real ball is very small at 50 m)
const TRAIL = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }), 14); TRAIL.frustumCulled = false; TRAIL.count = 0; scene.add(TRAIL); const TRAILP = []; BALL.castShadow = true; scene.add(BALL); BALL.visible = false;
// the bat is held in both hands and swung on a real arc: three key positions (the stance, the moment of contact out in front of the plate,
// the follow-through), with the hands placed on the handle by inverse kinematics. The sweet spot passes through the contact point.
const BATKEY = s => [[V3(-s * 0.12, 1.32, -0.12), V3(-s * 0.25, 0.95, 0.3).normalize()], [V3(s * 0.02, 1.0, -0.32), V3(s * 0.38, 0.92, -0.92).sub(V3(s * 0.02, 1.0, -0.32)).normalize()], [V3(s * 0.18, 1.25, -0.1), V3(-s * 0.15, 0.55, 0.85).normalize()]];
const C_LOCAL = s => V3(s * 0.38, 0.92, -0.92);
function dropBat(P) { if (P.bat) { P.G.remove(P.bat); P.bat = null; } }
function batFrame(P) { const s = LEFTY.has(P.short) ? 1 : -1, K = BATKEY(s); let H, D, tw; const sw = P.act && P.act.n === "swing" ? clampN((GAME.T - P.act.t0) / P.act.d, 0, 1) : (P.swungAt !== undefined && GAME.T - P.swungAt < 1.2 ? 1 : -1);
  if (sw < 0) { const wg = Math.sin(GAME.T * 2.2) * 0.05; H = K[0][0].clone(); D = K[0][1].clone().add(V3(0, 0, wg)).normalize(); tw = 0.4 * s; }
  else if (sw < 0.4) { const t = (sw / 0.4) ** 2; H = K[0][0].clone().lerp(K[1][0], t); D = K[0][1].clone().lerp(K[1][1], t).normalize(); tw = lerpN(0.4 * s, -0.2 * s, t); }
  else { const t = Math.min(1, (sw - 0.4) / 0.6); H = K[1][0].clone().lerp(K[2][0], t); D = K[1][1].clone().lerp(K[2][1], t).normalize(); tw = lerpN(-0.2 * s, -0.95 * s, t); }
  P.torso.rotation.y = tw; P.bat.position.copy(H); P.bat.quaternion.setFromUnitVectors(UP, D); const bottom = P.G.localToWorld(H.clone().addScaledVector(D, 0.03)), top = P.G.localToWorld(H.clone().addScaledVector(D, 0.12));
  armIK(P, s < 0 ? "L" : "R", bottom, V3(s < 0 ? -0.4 : 0.4, -1, 0.3)); armIK(P, s < 0 ? "R" : "L", top, V3(s < 0 ? 0.4 : -0.4, -1, 0.3)); }
const GAME = { on: false, ei: 0, T: 0, cues: [], st: null, phase: "pre", paused: false, ball: { mode: "hide" }, cheer: 0, last: "", batter: null, balls: 0, strikes: 0 };
const cue = (t, fn) => GAME.cues.push({ t, fn });
const team = hi => hi % 2 ? "BOS" : "PIT", other = t => t === "PIT" ? "BOS" : "PIT", P_ = n => PEOPLE[NAMES[n] || n];
function fielder(n, hi = GAME.st.half) { const t = other(team(hi)); const e = LINEUP[t].find(([, p]) => POSN[p] === n); return PEOPLE[e[0]]; }
function slotOf(tm, short) { if (short === "O'Brien") return 7; if (short === "Farrell") return 8; return LINEUP[tm].findIndex(([n]) => n === NAMES[short]); }
function benchSpot(tm, k) { const B = BENCH[tm]; return B.p.clone().addScaledVector(B.along, -3.9 + k * 0.7); }
const benchFace = tm => BENCH[tm].face;

// ---------- the game's state: bases, outs, runs, whose turn ----------
function freshState() { return { half: 0, bases: [null, null, null, null], outs: 0, score: { PIT: 0, BOS: 0 }, line: [[], []], order: { PIT: 0, BOS: 0 }, halfRuns: 0, card: [] }; }
const CODE = e => ({ K: "K", Kc: "Kc", KE: "K", F: "F" + e.loc, P: "P" + e.loc, Pf: "F" + e.loc + "f", G: e.loc, S: "1B", SX: "1B", T: "3B", Tgr: "3B", HRi: "HR", BB: "BB", HBP: "HP", E: "E" + e.loc, FC: "FC" })[e.k];
function applyEvent(e, S) { const tm = team(e.half), old = S.bases.slice(), nb = [null, null, null, null], moved = new Set(), bat = e.b;
  for (const tok of e.mv.split(" ")) { const f = tok[0], to = tok[tok.length - 1], who = f === "B" ? bat : old[+f]; if (f !== "B") moved.add(+f); if (to === "H") { S.score[tm]++; S.halfRuns++; } else if (to === "x") S.outs++; else nb[+to] = who; }
  for (let b = 1; b <= 3; b++) if (old[b] && !moved.has(b) && !nb[b]) nb[b] = old[b]; S.bases = nb;
  if (!["SB", "SBE", "CS"].includes(e.k)) { const s = slotOf(tm, bat); S.order[tm] = (s + 1) % 9; S.card.push({ tm, slot: s, inn: e.half >> 1, code: CODE(e), pinch: bat === "O'Brien" || bat === "Farrell" ? bat : null }); }
  if (e.last) { S.line[e.half % 2].push(S.halfRuns); S.halfRuns = 0; S.outs = 0; S.bases = [null, null, null, null]; S.half = e.half + 1; } }
const stateAt = i => { const S = freshState(); for (let k = 0; k < i; k++) applyEvent(EVENTS[k], S); return S; };
const batterFor = (e, S) => ["SB", "SBE", "CS"].includes(e.k) ? (() => { const tm = team(e.half), s = S.order[tm]; return LINEUP[tm][s][0].split(" ").pop(); })() : e.b;

// ---------- people moving: a path of points at a speed; then they stand and face something ----------
function turnTo(G, ty, k) { let dy = ty - G.rotation.y; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; G.rotation.y += dy * Math.min(1, k); }
function goTo(P, pts, speed, face) { P.path = (Array.isArray(pts) ? pts : [pts]).map(p => p.clone().setY(0)); P.speed = speed; P.faceAt = face || null; }
function act(P, n, d) { P.act = { n, t0: GAME.T, d }; }
function stand(P, pose, faceAt) { P.path = []; P.base = pose; if (faceAt) P.faceAt = faceAt; }
function updatePerson(P, dt) { const G = P.G; let moving = false; if (P.ph0 === undefined) P.ph0 = Math.random() * 10;
  // walking and running: speed builds up and dies away, and they turn smoothly toward where they're going
  if (P.path && P.path.length) { const tgt = P.path[0], d = V3(tgt.x - G.position.x, 0, tgt.z - G.position.z), L = d.length(), want = P.path.length > 1 ? (P.speed || 3) : Math.min(P.speed || 3, 1.2 + L * 2.2); P.v = lerpN(P.v || 0, want, Math.min(1, dt * 5)); const step = P.v * dt;
    if (L <= Math.max(step, 0.02)) { G.position.x = tgt.x; G.position.z = tgt.z; P.path.shift(); } else { G.position.addScaledVector(d, step / L); moving = true; }
    if (L > 0.05) turnTo(G, Math.atan2(-d.x, -d.z), dt * 9); } else P.v = 0;
  // standing still: face what matters (the ball in play, else where they were told to look)
  const ballLive = GAME.ball.mode === "path" && BALL.visible, onField = !P.bat && P.base !== "sit";
  if (!moving) { const f = ballLive && onField ? BALL.position : P.faceAt; if (f) { const dx = f.x - G.position.x, dz = f.z - G.position.z; if (dx * dx + dz * dz > 0.04) turnTo(G, Math.atan2(-dx, -dz), dt * (ballLive ? 7 : 4)); } }
  G.position.y = floorAt(G.position.x, G.position.z);
  const base = P.base === "ready" && !GAME.live && P.role !== "UMP_B" ? "relax" : (P.base || "ready"); setPose(P, moving ? "stand" : base); const z = (j, x, y, zz) => j.rotation.set(x, y || 0, zz || 0);
  if (!moving && base !== "sit") { const t = GAME.T + P.ph0; P.torso.rotation.z += Math.sin(t * 0.9) * 0.025; P.hips.position.x = Math.sin(t * 0.45) * 0.02; P.torso.rotation.x += Math.sin(t * 1.7) * 0.012; }
  if (moving) { // a real stride: step length and cadence from the speed; the thigh swings forward, the knee bends during the swing, the arms swing opposite
    const v = Math.max(0.4, P.v), run = v > 3.0, stepL = run ? 0.6 + 0.24 * v : 0.3 + 0.28 * v, A = clampN(Math.asin(Math.min(0.95, stepL / 2 / 0.88)), 0.15, run ? 0.9 : 0.5), kneeMax = run ? 1.7 : 0.7; P.ph = (P.ph || 0) + dt * Math.PI * v / stepL; const s = Math.sin(P.ph), c = Math.cos(P.ph);
    z(P.lL, A * s, 0, -0.04); z(P.lR, -A * s, 0, 0.04); z(P.kL, -(0.06 + kneeMax * Math.pow(Math.max(0, c), 1.4))); z(P.kR, -(0.06 + kneeMax * Math.pow(Math.max(0, -c), 1.4)));
    z(P.aL, -(run ? 0.75 : 0.32) * s, 0, -0.1); z(P.aR, (run ? 0.75 : 0.32) * s, 0, 0.1); z(P.eL, run ? 1.5 : 0.25); z(P.eR, run ? 1.5 : 0.25); z(P.torso, run ? -0.22 : -0.04, 0.1 * s); P.hips.position.y = run ? 0.89 + 0.045 * Math.abs(s) : 0.905 + 0.02 * Math.cos(2 * P.ph); }
  if (P.act) { const u = (GAME.T - P.act.t0) / P.act.d; if (u > 1 || u < 0) P.act = null; else { const n = P.act.n;
      if (n === "windup") { if (u < 0.55) { const k = Math.sin(u / 0.55 * Math.PI); z(P.aL, -2.6, 0, -0.3); z(P.aR, -2.7, 0, 0.3); z(P.lL, 1.1 * k); z(P.kL, -1.3 * k); z(P.torso, 0.1 * k, 0.3 * k); } else { const v = (u - 0.55) / 0.45; z(P.torso, -0.5 * v); z(P.lL, 0.7); z(P.kL, -0.5); z(P.lR, -0.3); z(P.kR, -0.4); z(P.aR, lerpN(-2.9, 1.1, v), 0, 0.3); z(P.aL, 0.6, 0, -0.4); z(P.eL, 1.2); } }
      else if (n === "throw") { z(P.aR, u < 0.4 ? -2.6 : lerpN(-2.6, 0.9, (u - 0.4) / 0.6), 0, 0.3); z(P.eR, u < 0.4 ? 1.4 : 0.3); z(P.aL, 0.8, 0, -0.3); z(P.torso, -0.3 * u, -0.4 + 0.8 * u); z(P.lL, 0.4); z(P.kL, -0.3); }
      else if (n === "swing") { z(P.torso, -0.15, lerpN(0.7, -1.1, Math.min(1, u * 1.6))); z(P.aL, -1.45, 0, 0.2); z(P.aR, -1.45, 0, -0.2); z(P.eL, -0.2); z(P.eR, -0.2); }
      else if (n === "catch") { z(P.aL, 1.9, 0, -0.25); z(P.eL, 0.4); }
      else if (n === "low") { z(P.torso, -0.95); z(P.aL, 1.1, 0, -0.1); z(P.aR, 0.9, 0, 0.1); z(P.kL, -1.0); z(P.kR, -1.0); z(P.lL, 0.7, 0, -0.2); z(P.lR, 0.7, 0, 0.2); P.hips.position.y = 0.72; }
      else if (n === "call") { z(P.aR, -2.9, 0, 0.2); z(P.eR, 0.5); }
      else if (n === "safe") { z(P.aL, 0, 0, -1.45); z(P.aR, 0, 0, 1.45); z(P.eL, 0); z(P.eR, 0); } } }
  if (P.bat && !moving) batFrame(P);
  // the head follows the ball (or home plate), within what a neck can do
  { const tgt = ballLive ? BALL.position : P.base === "sit" ? null : V3(0, 1.2, 0); if (tgt) { P.G.updateMatrixWorld(true); const hp = P.head.getWorldPosition(V3(0, 0, 0)), d = tgt.clone().sub(hp), inv = P.torso.getWorldQuaternion(new THREE.Quaternion()).invert(), l = d.applyQuaternion(inv);
      const yw = clampN(Math.atan2(-l.x, -l.z), -1.2, 1.2), pt = clampN(Math.atan2(l.y, Math.hypot(l.x, l.z)), -0.7, 0.6); P.hy = lerpN(P.hy || 0, yw, Math.min(1, dt * 8)); P.hx = lerpN(P.hx || 0, pt, Math.min(1, dt * 8)); P.head.rotation.set(P.hx, P.hy, 0, "YXZ"); } }
  if (P.reach && GAME.T < P.reach && BALL.visible) { P.G.updateMatrixWorld(true); const sh = P.aL.getWorldPosition(V3(0, 0, 0)), d = BALL.position.clone().sub(sh), L = d.length(); armIK(P, "L", L < 0.6 ? BALL.position : sh.addScaledVector(d, 0.55 / L), V3(-0.8, -0.6, 0.4)); } else if (P.reach && GAME.T >= P.reach) P.reach = null; }

// ---------- the ball: held, or flying along arcs, rolls and straight lines ----------
function hold(P, hand = "R") { GAME.ball = { mode: "held", P, hand }; BALL.visible = true; }
function fly(segs, then) { GAME.ball = { mode: "path", segs, then }; BALL.visible = true; }
const handPos = (P, hand) => (hand === "L" ? P.handL : P.handR).getWorldPosition(V3(0, 0, 0));
function updateTrail() { const B = GAME.ball; if (B.mode === "path" && BALL.visible) { TRAILP.unshift(BALL.position.clone()); if (TRAILP.length > 14) TRAILP.pop(); } else TRAILP.length = 0; const m = new THREE.Matrix4(); TRAIL.count = Math.max(0, TRAILP.length - 1); for (let i = 1; i < TRAILP.length; i++) { const r = 0.034 * (1 - i / 15); m.makeScale(r, r, r).setPosition(TRAILP[i]); TRAIL.setMatrixAt(i - 1, m); } TRAIL.instanceMatrix.needsUpdate = true; }
function updateBall() { const B = GAME.ball; if (B.mode === "hide") { BALL.visible = false; return; } if (B.mode === "held") { BALL.position.copy(handPos(B.P, B.hand)); return; }
  const T = GAME.T; let s = B.segs.find(s => T < s.t1) || B.segs[B.segs.length - 1]; const u = clampN((T - s.t0) / (s.t1 - s.t0), 0, 1);
  if (s.type === "roll") { const e = 1 - Math.pow(1 - u, 1.6); BALL.position.copy(s.a).lerp(s.b, e).setY(0.04); } else { BALL.position.copy(s.a).lerp(s.b, u); BALL.position.y += (s.h || 0) * 4 * u * (1 - u); }
  if (T >= B.segs[B.segs.length - 1].t1 && B.then) { const f = B.then; B.then = null; f(); } }
const seg = (t0, dur, a, b, h, type) => ({ t0, t1: t0 + dur, a: a.clone(), b: b.clone(), h, type });

// ---------- building blocks of plays ----------
const RUN = 7.3, THROW = 30;
function runPath(P, from, to) { const pts = []; for (let b = from + 1; b <= to; b++) pts.push(BP(b)); return pts; }
const pathLen = (P, pts) => { let d = 0, p = P.G.position.clone().setY(0); for (const q of pts) { d += p.distanceTo(q); p = q; } return d; };
function runAt(t, P, from, to, speed = RUN) { const pts = runPath(P, from, to); cue(t, () => goTo(P, pts, speed, to < 4 ? V3(0, 0, 0) : null)); return t + 0.2 + (from === 0 ? 27.4 * (to - from) : 27.43 * (to - from)) / speed; }
function throwAt(t, from, to, toPt, h, onCatch) { const a = from.G.position.clone().setY(1.6), b = (toPt || to.G.position).clone().setY(1.3), d = a.distanceTo(b), dur = Math.max(0.35, d / THROW);
  cue(t, () => { act(from, "throw", 0.5); }); if (to) cue(t + 0.25 + dur - 0.4, () => { to.reach = t + 0.25 + dur + 0.2; }); cue(t + 0.25, () => { const a2 = handPos(from, "R"); fly([seg(GAME.T, dur, a2, b, h ?? d * 0.04, "arc")], () => { if (to) { hold(to, "L"); act(to, "catch", 0.5); sfx("pop", to.G.position, 0.5); } if (onCatch) onCatch(); }); }); return t + 0.25 + dur; }
function catchAt(t, P) { cue(t - 0.45, () => { P.reach = t + 0.25; }); cue(t, () => { hold(P, "L"); act(P, "catch", 0.6); sfx("pop", P.G.position, 0.5); }); }
const CONTACT = V3(0.3, 0.92, 0.1);
function cheer(v, t) { cue(t, () => { GAME.cheer = Math.max(GAME.cheer, v); }); }
function say2(t, text) { cue(t, () => { GAME.last = text; drawPanel(); }); }

// ---------- one pitch; returns when the ball reaches the plate ----------
function throwPitch(t, kind, batter, final) { const Pp = fielder(1), C = fielder(2), ump = PEOPLE["Tommy Connolly"], lefty = LEFTY.has(batter.short);
  cue(t, () => { hold(Pp, "R"); act(Pp, "windup", 1.3); GAME.live = true; }); cue(t + 1.81 + (final ? 6 : 1.4), () => { GAME.live = false; }); const rel = t + 1.25, arr = rel + 0.56;
  const MITT = V3(0, 0.75, 0.75);
  cue(rel, () => { const a = handPos(Pp, "R"); if (kind === "H") fly([seg(GAME.T, 0.56, a, batter.G.position.clone().setY(1.0), 0.25, "arc")]); else if (kind === "X" || kind === "F") fly([seg(GAME.T, 0.56, a, CONTACT, 0.25, "arc")]);
    else { const m = MITT.clone().add(kind === "B" ? V3((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.7, 0) : V3((Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.2, 0)), mid = V3(m.x * 0.6, m.y + 0.05, -0.2); fly([seg(GAME.T, 0.5, a, mid, 0.25, "arc"), seg(GAME.T + 0.5, 0.07, mid, m, 0, "line")]); } });
  cue(arr - 0.45, () => { C.reach = arr + 0.4; });
  if (!final) for (let b = 1; b <= 3; b++) { const rn = GAME.st.bases[b] && P_(GAME.st.bases[b]); if (!rn) continue; const home = BP(b).clone().add(b === 1 ? V3(-0.6, 0, 0.6) : b === 2 ? V3(0.6, 0, 0.6) : V3(0.6, 0, -0.4)), lead = BP(b).clone().lerp(BP(b + 1), b === 3 ? 0.08 : 0.12); cue(t + 0.1, () => goTo(rn, lead, 1.8, V3(0, 0, 0))); cue(arr + 1.0, () => { goTo(rn, home, 2.2, V3(0, 0, 0)); rn.arrive = () => stand(rn, "ready", V3(0, 0, 0)); }); }
  if (["S", "F", "X"].includes(kind)) cue(arr - 0.18, () => { act(batter, "swing", 0.45); batter.swungAt = GAME.T; });
  cue(arr, () => { if (kind === "X" || kind === "F") sfx("crack", CONTACT, kind === "X" ? 1 : 0.6); if (kind === "B" || kind === "S" || kind === "C") cue(GAME.T + 0.07, () => { hold(C, "L"); act(C, "catch", 0.5); sfx("pop", MITT, 0.7); if (kind === "C" || kind === "S") act(ump, "call", 1.0); });
    if (kind === "F") { const side = Math.random() < 0.5 ? -1 : 1, end = V3(side * (8 + Math.random() * 14), 4, 10 + Math.random() * 8); fly([seg(GAME.T, 1.2, CONTACT, end, 6, "arc")], () => { GAME.ball = { mode: "hide" }; }); }
    if (kind === "H") { act(batter, "safe", 0.6); GAME.ball = { mode: "hide" }; }
    if (kind === "B") GAME.balls++; else if (kind === "S" || kind === "C" || (kind === "F" && GAME.strikes < 2)) GAME.strikes++; drawPanel();
    });
  if (!final && (kind === "B" || kind === "S" || kind === "C")) throwAt(arr + 2.0, C, Pp, null, 1.2);
  if (kind === "F") cue(arr + 3, () => hold(Pp, "R"));
  return arr; }

// ---------- the plays themselves ----------
function locPt(n, kind) { const ang = { 7: -0.5, 8: 0.02, 9: 0.5 }[n]; if (ang !== undefined) return dir(ang).multiplyScalar(kind === "F" ? { 7: 72, 8: 86, 9: 66 }[n] : kind === "S" ? { 7: 52, 8: 58, 9: 50 }[n] : 60); return FIELDPOS[NPOS[n]].clone(); }
function choreograph(e, S, tc) { const bat = P_(e.b) || GAME.batter, k = e.k, runners = {}; for (let b = 1; b <= 3; b++) if (S.bases[b]) runners[b] = P_(S.bases[b]);
  const mv = e.mv.split(" "), dest = from => { const t = mv.find(m => m[0] === String(from)); return t ? t[t.length - 1] : null; }, toB = d => d === "H" ? 4 : +d;
  const advanceRunners = (t0, sp = RUN) => { let end = t0; for (const b of [3, 2, 1]) { const r = runners[b], d = dest(b); if (!r || !d || d === "x") continue; end = Math.max(end, runAt(t0, r, b, toB(d), sp)); } return end; };
  cue(tc + 0.15, () => { if (bat.bat) { dropBat(bat); bat.swungAt = undefined; } });
  const BD = dest("B"); let end = tc + 3;
  if (k === "K" || k === "Kc") { end = tc + 2.5; cue(tc + 1.2, () => goTo(bat, benchSpot(team(e.half), slotOf(team(e.half), e.b)), 2.2)); }
  else if (k === "KE") { const C = fielder(2), bs = V3(0.5, 0, 16.5); cue(tc, () => fly([seg(GAME.T, 1.1, V3(0, 0.6, 0.6), bs, 0, "roll")])); cue(tc + 0.3, () => goTo(C, bs, 6.2)); const tB = runAt(tc + 0.4, bat, 0, 1); advanceRunners(tc + 0.3); catchAt(tc + 2.8, C); end = throwAt(tc + 3.3, C, fielder(3), B1) + 1; }
  else if (k === "BB" || k === "HBP") { end = runAt(tc + 1.0, bat, 0, 1, 3.5); advanceRunners(tc + 1.0, 3.5); }
  else if (k === "F" || k === "P" || k === "Pf") { const n = e.loc, Fp = fielder(n), pt = k === "Pf" ? (n === 2 ? V3(-3, 0, 6) : dir(-D45 - 0.18).multiplyScalar(26)) : k === "P" ? FIELDPOS[NPOS[n]].clone().add(V3(1.5, 0, 2)) : locPt(n, "F");
    const hang = k === "F" && n >= 7 ? 4.3 : 4.8, h = k === "F" && n >= 7 ? 28 : 34; cue(tc, () => fly([seg(GAME.T, hang, CONTACT, pt.clone().setY(1.7), h, "arc")])); cue(tc + 0.25, () => goTo(Fp, pt, 6.5, V3(0, 0, 0))); catchAt(tc + hang, Fp);
    cue(tc + 0.3, () => goTo(bat, [V3(0, 0, 0).lerp(B1, 0.6)], 6)); cue(tc + hang + 0.6, () => goTo(bat, benchSpot(team(e.half), slotOf(team(e.half), e.b)), 2.5));
    end = tc + hang + 2; let tagged = false; for (const b of [3, 2]) { const d = dest(b); if (runners[b] && d && d !== "x") { tagged = true; const ta = runAt(tc + hang + 0.15, runners[b], b, toB(d)); end = Math.max(end, throwAt(tc + hang + 0.6, Fp, d === "H" ? fielder(2) : fielder(5), d === "H" ? V3(0, 0, -0.5) : B3, 4) + 0.5, ta); } } }
  else if (k === "G" || k === "E" || k === "FC") { const seq = String(e.loc).split("-").map(Number), a = seq[0], Fa = fielder(a), pt = FIELDPOS[NPOS[a]].clone().lerp(V3(0, 0, 0), a === 1 ? 0.25 : 0.12), dur = Math.max(0.6, CONTACT.distanceTo(pt) / 24);
    cue(tc, () => fly([seg(GAME.T, 0.35, CONTACT, CONTACT.clone().lerp(pt, 0.25).setY(0.05), 0.6, "arc"), seg(GAME.T + 0.35, dur, CONTACT.clone().lerp(pt, 0.25).setY(0.05), pt, 0, "roll")])); cue(tc + 0.1, () => { goTo(Fa, pt, 5); }); cue(tc + 0.35 + dur - 0.05, () => act(Fa, "low", 0.5));
    const tGet = tc + 0.35 + dur; let tBat;
    if (k === "E") { cue(tGet, () => fly([seg(GAME.T, 0.8, pt.clone().setY(0.3), pt.clone().add(V3(1.6, 0, -1.2)), 0.2, "roll")])); cue(tGet + 0.2, () => goTo(Fa, pt.clone().add(V3(1.6, 0, -1.2)), 3)); catchAt(tGet + 1.4, Fa); tBat = runAt(tc + 0.3, bat, 0, 1); advanceRunners(tc + 0.2); end = Math.max(tBat, throwAt(tGet + 2.0, Fa, fielder(3), B1) + 0.8); }
    else if (k === "FC") { const Fb = fielder(seq[1]); catchAt(tGet, Fa); cue(tc + 0.2, () => goTo(Fb, B2.clone().add(V3(0.4, 0, 0.5)), 6.5, Fa.G.position)); const tThrow = throwAt(tGet + 0.3, Fa, Fb, B2); const r1 = runners[1]; cue(tc + 0.1, () => goTo(r1, [B2.clone().lerp(B1, 0.12)], RUN * 0.85)); cue(tThrow + 0.4, () => goTo(r1, benchSpot(team(e.half), slotOf(team(e.half), S.bases[1])), 2.5)); tBat = runAt(tc + 0.3, bat, 0, 1); end = Math.max(tBat, tThrow) + 1; }
    else { const b = seq[seq.length - 1], Fb = fielder(b), covers = b === 3 ? B1 : b === 1 ? B1 : B2; catchAt(tGet, Fa); if (b !== a) cue(tc + 0.2, () => goTo(Fb, covers.clone(), 6, Fa.G.position)); const tThrow = a === b ? tGet + 1.5 : throwAt(tGet + 0.35, Fa, Fb, covers);
      cue(tc + 0.3, () => goTo(bat, [B1.clone().lerp(V3(0, 0, 0), 0.04), B1.clone().lerp(V3(0, 0, 0), -0.25)], Math.min(RUN, 27 / Math.max(1, tThrow + 0.35 - tc - 0.3)))); cue(tThrow + 0.6, () => act(PEOPLE["Hank O'Day"], "call", 0.9)); cue(tThrow + 1.2, () => goTo(bat, benchSpot(team(e.half), slotOf(team(e.half), e.b)), 2.5)); end = tThrow + 2; } }
  else if (k === "S" || k === "SX") { const n = e.loc, Fp = fielder(n); let pt;
    if (n >= 7) { pt = locPt(n, "S"); const mid = V3(0, 0, 0).lerp(pt, 0.4); cue(tc, () => fly([seg(GAME.T, 0.5, CONTACT, mid.clone().setY(0.05), 1.0, "arc"), seg(GAME.T + 0.5, pt.distanceTo(mid) / 20, mid, pt, 0, "roll")])); const tA = tc + 0.5 + pt.distanceTo(mid) / 20; cue(tc + 0.2, () => goTo(Fp, pt, 6.5)); catchAt(tA, Fp);
      if (k === "SX") { const F4 = fielder(4); cue(tc + 0.5, () => goTo(F4, B2.clone().add(V3(0.5, 0, 0.6)), 6, pt)); cue(tc + 0.3, () => goTo(bat, [B1.clone().add(V3(0.6, 0, -0.6)), B2.clone().lerp(B1, 0.1)], RUN)); const tT = throwAt(tA + 0.4, Fp, F4, B2, 3); cue(tT + 0.2, () => act(F4, "low", 0.6)); cue(tT + 0.4, () => act(PEOPLE["Hank O'Day"], "call", 0.9)); cue(tT + 1.4, () => goTo(bat, benchSpot(team(e.half), slotOf(team(e.half), e.b)), 2.5)); end = tT + 2.5; }
      else { const tB = runAt(tc + 0.3, bat, 0, 1), tR = advanceRunners(tc + 0.15); const cut = fielder(6); const tT = throwAt(tA + 0.5, Fp, cut, V3(0, 0, 0).lerp(B2, 0.8), 3); end = Math.max(tB, tR, tT) + 1; cheer(team(e.half) === "BOS" ? 0.8 : 0.15, tc + 0.3); } }
    else { pt = n === 3 ? B1.clone().add(V3(-4, 0, -1)) : B3.clone().add(V3(4, 0, -1)).lerp(V3(0, 0, 0), 0.25); cue(tc, () => fly([seg(GAME.T, Math.max(1.2, CONTACT.distanceTo(pt) / 9), CONTACT, pt, 0.3, "roll")])); const tA = tc + Math.max(1.2, CONTACT.distanceTo(pt) / 9); cue(tc + 0.2, () => goTo(Fp, pt, 6)); catchAt(tA, Fp);
      const tB = runAt(tc + 0.3, bat, 0, 1); advanceRunners(tc + 0.2); end = Math.max(tB, throwAt(tA + 0.5, Fp, fielder(n === 3 ? 1 : 3), B1) + 0.6); cue(tB, () => act(PEOPLE["Hank O'Day"], "safe", 0.8)); } }
  else if (k === "T" || k === "Tgr" || k === "HRi") { const n = e.loc, Fp = fielder(n), ang = { 7: -0.5, 8: 0.05, 9: 0.55 }[n], land = k === "Tgr" ? dir(ang).multiplyScalar(ropeDist(ang * 180 / Math.PI) + 5) : k === "HRi" ? dir(ang).multiplyScalar(112) : dir(ang + 0.08).multiplyScalar(74), hang = k === "T" ? 2.6 : 4.4;
    cue(tc, () => fly([seg(GAME.T, hang, CONTACT, land.clone().setY(k === "Tgr" ? 1.2 : 0.05), k === "T" ? 9 : 30, "arc")], () => { if (k === "Tgr") GAME.ball = { mode: "hide" }; })); cue(tc + 0.2, () => goTo(Fp, k === "Tgr" ? dir(ang).multiplyScalar(ropeDist(ang * 180 / Math.PI) - 1.5) : land, 6.8));
    const toBase = k === "HRi" ? 4 : 3, tB = runAt(tc + 0.3, bat, 0, toBase, k === "Tgr" ? 6 : RUN * (k === "HRi" ? 1.03 : 1)), tR = advanceRunners(tc + 0.15); end = Math.max(tB, tR) + 1.5; cheer(team(e.half) === "BOS" ? 1 : 0.2, tc + 0.5);
    if (k !== "Tgr") { const roll = k === "HRi" ? dir(ang).multiplyScalar(ropeDist(ang * 180 / Math.PI) - 4) : dir(ang + 0.1).multiplyScalar(ropeDist((ang + 0.1) * 180 / Math.PI) - 3), tL = tc + hang, tRoll = tL + land.distanceTo(roll) / 9;
      cue(tL, () => fly([seg(GAME.T, tRoll - tL, land, roll, 0, "roll")])); cue(tL - 0.5, () => goTo(Fp, roll, 6.8)); catchAt(tRoll + 0.2, Fp); const relay = fielder(n === 9 ? 4 : 6), rp = dir(ang).multiplyScalar(42); cue(tc + 1, () => goTo(relay, rp, 6, roll));
      const t1 = throwAt(tRoll + 0.6, Fp, relay, rp, 5); end = Math.max(end, throwAt(t1 + 0.4, relay, fielder(k === "HRi" ? 2 : 5), k === "HRi" ? V3(0, 0, -0.4) : B3) + 1); }
    else { cue(tc + hang + 0.3, () => { act(PEOPLE["Hank O'Day"], "call", 1); }); cue(tc + hang + 3, () => hold(fielder(1), "R")); } }
  else if (k === "SB" || k === "SBE" || k === "CS") { const C = fielder(2), F4 = fielder(4); if (k === "CS") { const r3 = runners[3], r1 = runners[1]; cue(tc - 1.2, () => goTo(r1, [B1.clone().lerp(B2, 0.45)], RUN)); cue(tc + 0.2, () => goTo(F4, B2.clone().add(V3(0.3, 0, 0.4)), 6, V3(0, 0, 0))); const t1 = throwAt(tc + 0.35, C, F4, B2, 2); cue(tc + 0.5, () => goTo(r3, [B3.clone().lerp(V3(0, 0, 0), 0.92)], RUN)); cue(t1 + 0.3, () => goTo(r1, B1.clone(), 5, B2));
      const t2 = throwAt(t1 + 0.3, F4, C, V3(0, 0, -0.6), 2); cue(t2 + 0.1, () => act(C, "low", 0.7)); cue(t2 + 0.5, () => act(ump(), "call", 1)); cue(t2 + 1.5, () => goTo(r3, benchSpot(team(e.half), slotOf(team(e.half), S.bases[3])), 2.5)); end = t2 + 3; }
    else { const r = runners[1], cover = fielder(k === "SB" ? 4 : 4); cue(tc - 1.6, () => goTo(r, [B2.clone().lerp(B1, 0.06)], RUN)); cue(tc + 0.2, () => goTo(cover, B2.clone().add(V3(0.3, 0, 0.5)), 6.5, V3(0, 0, 0)));
      if (k === "SB") { const t1 = throwAt(tc + 0.35, C, cover, B2, 2); cue(t1 + 0.05, () => act(cover, "low", 0.5)); cue(t1 + 0.3, () => act(PEOPLE["Hank O'Day"], "safe", 0.8)); end = t1 + 2.5; }
      else { const cfp = dir(0).multiplyScalar(48), F8 = fielder(8); cue(tc + 0.35, () => act(C, "throw", 0.5)); cue(tc + 0.6, () => fly([seg(GAME.T, 0.9, V3(0, 1.5, 0), B2.clone().setY(1.2), 2, "arc"), seg(GAME.T + 0.9, 2.2, B2, cfp, 0, "roll")])); cue(tc + 0.9, () => goTo(F8, cfp, 6.5)); catchAt(tc + 3.8, F8);
        const tr = runAt(tc + 1.5, r, 2, 3), t3 = runAt(tc + 1.0, runners[3], 3, 4); cheer(0.1, tc + 1.6); end = Math.max(tr, t3, throwAt(tc + 4.2, F8, fielder(5), B3, 4)) + 1; } } }
  return end; }
const ump = () => PEOPLE["Tommy Connolly"];

// ---------- pitches the record doesn't give: plausible ones that fit the result ----------
function pitchesFor(e) { const r = mulberry(e.i * 7919 + 13), seq = [], k = e.k, pick = a => a[r() * a.length | 0];
  if (k === "SB" || k === "SBE" || k === "CS") return ["B"]; let b = 0, s = 0;
  const add = c => { seq.push(c); if (c === "B") b++; else if (c === "S" || c === "C" || (c === "F" && s < 2)) s++; };
  if (k === "K" || k === "Kc" || k === "KE") { const nb = r() * 3 | 0; let pool = [...Array(nb).fill("B"), "S", pick(["S", "F", "C"])]; pool.sort(() => r() - 0.5); pool.forEach(add); if (r() < 0.3) add("F"); seq.push(k === "Kc" ? "C" : "S"); return seq; }
  if (k === "BB") { const pool = ["B", "B", "B", ...Array(r() * 3 | 0).fill(0).map(() => pick(["S", "F", "C"]))]; pool.sort(() => r() - 0.5); pool.forEach(c => { if ((c !== "B" || b < 3) && (c === "B" || s < 2)) add(c); }); while (b < 3) add("B"); seq.push("B"); return seq; }
  const n = r() * 3 | 0; for (let i = 0; i < n; i++) { const c = pick(["B", "S", "F", "C", "B"]); if ((c === "B" && b < 3) || (c !== "B" && s < 2)) add(c); } seq.push(k === "HBP" ? "H" : "X"); return seq; }

// ---------- running the game ----------
function placeAll(S) { GAME.st = S; const bt = team(S.half), ft = other(bt), rng = mulberry(S.half * 31 + 7);
  for (const [nm, pos] of LINEUP[ft]) { const P = PEOPLE[nm], p = FIELDPOS[pos]; P.path = []; P.G.position.set(p.x, floorAt(p.x, p.z), p.z); stand(P, pos === "C" ? "crouch" : pos === "P" ? "stand" : "ready", V3(0, 0, 0)); if (pos === "C") P.G.position.set(0, 0, 0.95); if (pos === "C") P.faceAt = V3(0, 0, -10); }
  const onBase = new Set(S.bases.filter(Boolean).map(n => NAMES[n]));
  const benchers = [...LINEUP[bt].map(([n]) => n), ...(bt === "BOS" ? ["Jack O'Brien", "Duke Farrell"] : [])]; benchers.forEach((nm, k) => { const P = PEOPLE[nm]; if (!P) return; P.path = []; if (onBase.has(nm)) { const b = S.bases.findIndex(x => x && NAMES[x] === nm), p = BP(b).clone().add(b === 1 ? V3(-0.6, 0, 0.6) : b === 2 ? V3(0.6, 0, 0.6) : V3(0.6, 0, -0.4)); P.G.position.copy(p); stand(P, "ready", V3(0, 0, 0)); } else { const p = benchSpot(bt, k); P.G.position.set(p.x, 0, p.z); P.G.rotation.y = benchFace(bt); stand(P, "sit", null); P.faceAt = null; } dropBat(P); });
  for (const nm of (ft === "BOS" ? ["Jack O'Brien", "Duke Farrell"] : [])) { const P = PEOPLE[nm]; if (!P) continue; const p = benchSpot("BOS", 10 + (nm[0] === "D" ? 1 : 0)); P.G.position.set(p.x, 0, p.z); P.G.rotation.y = benchFace("BOS"); stand(P, "sit", null); P.faceAt = null; }
  const u = ump(); u.G.position.set(0.3, 0, 1.9); stand(u, "ready", V3(0, 0, -10)); const o = PEOPLE["Hank O'Day"], op = B1.clone().add(V3(3, 0, 2.5)); o.G.position.copy(op); stand(o, "ready", V3(0, 0, 0));
  hold(fielder(1, S.half), "R"); GAME.balls = GAME.strikes = 0; SCORE.line = S.line.map(a => a.slice()); drawScore(); drawCard(S); }
function batterUp(e, S, instant) { const short = batterFor(e, S), P = P_(short); if (!P) return; P.short = short; GAME.batter = P; const box = BATTERS_BOX(LEFTY.has(short)); const rotY = LEFTY.has(short) ? Math.PI / 2 : -Math.PI / 2; CONTACT.copy(C_LOCAL(LEFTY.has(short) ? 1 : -1).applyAxisAngle(UP, rotY).add(box)); P.swungAt = undefined;
  const done = () => { stand(P, "bat", null); P.G.rotation.y = rotY; if (!P.bat) { P.bat = new THREE.Mesh(BATG, BATM); P.bat.castShadow = true; P.G.add(P.bat); } };
  if (instant) { P.G.position.copy(box); done(); P.walkT = 0; } else { const sp = paceKey === "brisk" ? 3.4 : 2.0; P.walkT = P.G.position.distanceTo(box) / sp; goTo(P, box, sp); P.arrive = done; } }
function startEvent(i, instant) { if (i >= EVENTS.length) { GAME.phase = "over"; GAME.last = "Final: Pittsburgh 7, Boston 3. Phillippe struck out ten; the Pirates lead the Series one game to none."; drawPanel(); return; }
  const e = EVENTS[i], S = GAME.st; GAME.ei = i; GAME.T = 0; GAME.cues = []; GAME.phase = "play"; GAME.balls = GAME.strikes = 0; batterUp(e, S, instant); const P = GAME.batter, pace = PACE[paceKey];
  const ps = pitchesFor(e); let t = instant ? 1.0 : Math.max(3.0, (P.walkT || 0) + 2.5); ps.forEach((c, j) => { const final = j === ps.length - 1; if (!final) { throwPitch(t, c, P); t += pace.gap; } else { const arr = throwPitch(t, c, P, true); const end = choreograph(e, S, arr); GAME.endT = end; cue(end + 0.5, () => finishEvent(e)); } });
  GAME.last = `${HALF_NAME(e.half)}. ${["SB", "SBE", "CS"].includes(e.k) ? "With " + P.short + " at bat" : P.short + " at bat"}.`; drawPanel(); }
function finishEvent(e) { applyEvent(e, GAME.st); GAME.last = e.text; markCard(); SCORE.line = GAME.st.line.map(a => a.slice()); drawScore(); drawPanel(); const pace = PACE[paceKey];
  if (e.last) { GAME.phase = "change"; GAME.T = 0; GAME.cues = []; settle(true); cue(pace.change, () => { placeAll(GAME.st); startEvent(e.i + 1); }); if (e.i === EVENTS.length - 1) { GAME.cues = []; cheer(0.2, 0); cue(1, () => startEvent(EVENTS.length)); } }
  else { GAME.phase = "between"; GAME.T = 0; GAME.cues = []; settle(false); cue(pace.between, () => startEvent(e.i + 1)); } }
// after a play: runners to their bases, the others to the bench, fielders back to their places, the ball back to the pitcher
function settle(change) { const S = GAME.st, bt = team(change ? S.half - 1 : S.half), ft = other(bt);
  for (const [nm, pos] of LINEUP[ft]) { const P = PEOPLE[nm]; if (change) goTo(P, benchSpot(ft, LINEUP[ft].findIndex(([n]) => n === nm)), 3.2); else goTo(P, pos === "C" ? V3(0, 0, 0.95) : FIELDPOS[pos], 3.5, V3(0, 0, 0)); P.arrive = () => stand(P, change ? "sit" : pos === "C" ? "crouch" : pos === "P" ? "stand" : "ready", change ? null : (pos === "C" ? V3(0, 0, -10) : V3(0, 0, 0))); }
  const onBase = S.bases.map(n => n && NAMES[n]); [...LINEUP[bt].map(([n]) => n), ...(bt === "BOS" ? ["Jack O'Brien", "Duke Farrell"] : [])].forEach((nm, k) => { const P = PEOPLE[nm]; if (!P) return; dropBat(P); const b = onBase.indexOf(nm);
    if (!change && b > 0) { goTo(P, BP(b).clone().add(b === 1 ? V3(-0.6, 0, 0.6) : b === 2 ? V3(0.6, 0, 0.6) : V3(0.6, 0, -0.4)), 3, V3(0, 0, 0)); P.arrive = () => stand(P, "ready", V3(0, 0, 0)); }
    else if (change) { const pos = LINEUP[bt].find(([n]) => n === nm); if (pos) { goTo(P, pos[1] === "C" ? V3(0, 0, 0.95) : FIELDPOS[pos[1]], 3.2, V3(0, 0, 0)); P.arrive = () => stand(P, pos[1] === "C" ? "crouch" : pos[1] === "P" ? "stand" : "ready", V3(0, 0, 0)); } }
    else { const p = benchSpot(bt, k); goTo(P, p, 2.6); P.arrive = () => { P.G.rotation.y = benchFace(bt); stand(P, "sit", null); P.faceAt = null; }; } });
  const Pp = fielder(1, change ? S.half : S.half); if (GAME.ball.mode !== "held" || GAME.ball.P !== Pp) { if (GAME.ball.mode === "held") throwAt(1.0, GAME.ball.P, Pp, null, 3); else cue(1.5, () => hold(Pp, "R")); } }
function jumpTo(i) { GAME.cues = []; for (const P of Object.values(PEOPLE)) { P.path = []; P.act = null; P.arrive = null; } const S = stateAt(i); placeAll(S); GAME.last = i < EVENTS.length ? HALF_NAME(EVENTS[i].half) + "." : ""; startEvent(i, true); }
const nextPlay = () => { if (!GAME.on) return; jumpTo(Math.min(EVENTS.length, GAME.phase === "play" ? GAME.ei + 1 : GAME.ei + 1)); };
const nextHalf = () => { if (!GAME.on) return; const h = GAME.st.half; const i = EVENTS.findIndex(e => e.half > (GAME.phase === "change" ? h - 1 : h)); jumpTo(i < 0 ? EVENTS.length : i); };
const toInning = n => { if (!GAME.on) startGame(); jumpTo(EVENTS.findIndex(e => e.half === (n - 1) * 2)); };
function startGame() { if (GAME.on) return; enterPark(); GAME.on = true; placeAll(freshState()); startEvent(0); }
function updateGame(dt) { if (!GAME.on) return; if (!GAME.paused) { GAME.T += dt; GAME.cues.sort((a, b) => a.t - b.t); while (GAME.cues.length && GAME.cues[0].t <= GAME.T) { const c = GAME.cues.shift(); c.fn(); } }
  for (const P of Object.values(PEOPLE)) { const was = P.path && P.path.length; updatePerson(P, GAME.paused ? 0 : dt); if (was && !P.path.length && P.arrive) { const f = P.arrive; P.arrive = null; f(); } } updateBall(); updateTrail(); GAME.cheer = Math.max(0, GAME.cheer - dt * 0.35); audioFrame(); if (CROWD.cheerU) { CROWD.cheerU.value = GAME.cheer; CROWD.timeU.value = performance.now() / 1000; } }
