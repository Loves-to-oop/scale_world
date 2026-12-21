// ---------- sound: the river, the wind in the palms, the town, the animals and birds, each sound from where it is ----------
// The birds and animals, the water at the bank and the wind in the palms are real recordings (SAMPLES; credits on the title card), today's
// birds of the Middle Euphrates standing in for those of the time; the river's rush, the town's murmur and the work are made here.
const SOUND = (() => { let ctx = null, master, outBus, outLP, verbSend, beds = {}, last = null, stepAcc = 0, gust = 0.5, gustT = 0, muted = false;
  const R = Math.random, P = V3(), F = V3(), U = V3(), _q = new THREE.Quaternion();
  const buf = (sec, fill) => { const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate); fill(b.getChannelData(0), ctx.sampleRate); return b; };
  let WHITE, BROWN;
  const loop = (b, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; s.start(0, R() * b.duration); return s; };
  const filt = (type, f, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }, gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const chain = (...ns) => { for (let i = 0; i < ns.length - 1; i++) ns[i].connect(ns[i + 1]); return ns[ns.length - 1]; };
  function at(x, y, z, vol = 1, ref = 6) { const p = ctx.createPanner(); p.panningModel = IS_HEADSET ? "equalpower" : "HRTF"; p.distanceModel = "inverse"; p.refDistance = ref; p.rolloffFactor = 1.1; p.maxDistance = 3000; p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; const g = gain(vol); g.connect(p); p.connect(outBus); return g; }
  const env = (g, t, a, hold, d, peak) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + d); };
  function tone(out, t, type, f0, f1, dur, peak, a = 0.01, filter) { const o = ctx.createOscillator(), g = gain(0); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); env(g, t, a, dur * 0.3, dur * 0.7, peak); if (filter) chain(o, filter, g, out); else chain(o, g, out); o.start(t); o.stop(t + a + dur + 0.05); }
  function hiss(out, t, dur, type, f, q, peak, a = 0.005) { const s = ctx.createBufferSource(); s.buffer = WHITE; const fl = filt(type, f, q), g = gain(0); env(g, t, a, dur * 0.2, dur * 0.8, peak); chain(s, fl, g, out); s.start(t, R() * 2); s.stop(t + a + dur + 0.05); return fl; }
  function voice(out, t, f0, dur, peak) { const vow = [[730, 1090, 2440], [530, 1840, 2480], [300, 870, 2240], [570, 840, 2410], [660, 1720, 2410]][(R() * 5) | 0], o = ctx.createOscillator(), g = gain(0), sum = gain(1);
    o.type = "sawtooth"; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * (0.85 + R() * 0.4), t + dur); vow.forEach((F, k) => chain(o, filt("bandpass", F * (f0 > 250 ? 1.15 : 1), 6), gain([1, 0.6, 0.25][k]), sum)); env(g, t, 0.04, dur * 0.5, dur * 0.5, peak); chain(sum, g, out); o.start(t); o.stop(t + dur + 0.1); }
  const CALLS = {
    sparrow(o, t) { for (let k = 0, n = 3 + (R() * 5 | 0); k < n; k++) tone(o, t + k * (0.09 + R() * 0.08), "sine", 3600 + R() * 1400, 3000 + R() * 1200, 0.06, 0.12); },
    dove(o, t) { const f = 470 + R() * 60; [0, 0.42, 0.9].forEach((d, k) => tone(o, t + d, "sine", f * (k === 1 ? 1.1 : 1), f * (k === 1 ? 1.02 : 0.94), k === 1 ? 0.38 : 0.28, 0.16, 0.06, filt("lowpass", 1200))); },
    swift(o, t) { for (let k = 0, n = 2 + (R() * 3 | 0); k < n; k++) tone(o, t + k * 0.12, "sawtooth", 5200 + R() * 800, 4200, 0.28, 0.03, 0.01, filt("bandpass", 5000, 3)); },   // screaming swifts, back from Africa in April
    hoopoe(o, t) { const f = 520 + R() * 40; for (let k = 0; k < 3; k++) tone(o, t + k * 0.22, "sine", f, f * 0.96, 0.12, 0.14, 0.01, filt("lowpass", 900)); },
    beeeater(o, t) { for (let k = 0, n = 2 + (R() * 3 | 0); k < n; k++) tone(o, t + k * 0.35, "triangle", 2600, 2300, 0.14, 0.07, 0.01, filt("bandpass", 2500, 3)); },   // bee-eaters passing over the river in spring
    kingfisher(o, t) { for (let k = 0; k < 6; k++) tone(o, t + k * 0.08, "square", 3300, 3000, 0.05, 0.035, 0.003, filt("bandpass", 3200, 4)); },
    heron(o, t) { tone(o, t, "sawtooth", 520, 380, 0.45, 0.1, 0.01, filt("bandpass", 900, 1.5)); hiss(o, t, 0.4, "bandpass", 1200, 1, 0.05); },
    frog(o, t) { const n = 8 + (R() * 8 | 0), f = 900 + R() * 400; for (let k = 0; k < n; k++) tone(o, t + k * 0.055, "square", f * (1 - k * 0.012), f * (1 - k * 0.012) * 0.9, 0.035, 0.04, 0.003, filt("bandpass", 1500, 2)); },
    donkey(o, t) { for (let k = 0; k < 4; k++) { const s = t + k * 0.55; tone(o, s, "sawtooth", 880, 820, 0.25, 0.12, 0.02, filt("bandpass", 1500, 2)); tone(o, s + 0.27, "sawtooth", 260, 220, 0.25, 0.14, 0.02, filt("lowpass", 900)); } },
    horse(o, t) { if (R() < 0.5) { hiss(o, t, 0.5, "bandpass", 700, 1.2, 0.18, 0.02); tone(o, t, "sawtooth", 70, 50, 0.4, 0.1, 0.02, filt("lowpass", 400)); } else { const os = ctx.createOscillator(), g = gain(0), lfo = ctx.createOscillator(), lg = gain(60); os.type = "sawtooth"; os.frequency.setValueAtTime(900, t); os.frequency.linearRampToValueAtTime(500, t + 1.1); lfo.frequency.value = 18; chain(lfo, lg); lg.connect(os.frequency); env(g, t, 0.05, 0.6, 0.5, 0.08); chain(os, filt("bandpass", 1400, 1.5), g, o); os.start(t); lfo.start(t); os.stop(t + 1.3); lfo.stop(t + 1.3); } },
    sheep(o, t) { const f = 380 + R() * 140, os = ctx.createOscillator(), g = gain(0), lfo = ctx.createOscillator(), lg = gain(f * 0.06); os.type = "sawtooth"; os.frequency.value = f; lfo.frequency.value = 22 + R() * 10; chain(lfo, lg); lg.connect(os.frequency); env(g, t, 0.05, 0.3, 0.3, 0.09); chain(os, filt("bandpass", 1400, 2), g, o); os.start(t); lfo.start(t); os.stop(t + 0.75); lfo.stop(t + 0.75); },
    dog(o, t) { for (let k = 0, n = 2 + (R() * 3 | 0); k < n; k++) { const s = t + k * (0.25 + R() * 0.15); tone(o, s, "sawtooth", 420, 260, 0.12, 0.16, 0.005, filt("bandpass", 900, 1.5)); hiss(o, s, 0.08, "bandpass", 1200, 1, 0.08); } },
    child(o, t) { voice(o, t, 280 + R() * 80, 0.35 + R() * 0.3, 0.1); }, woman(o, t) { voice(o, t, 200 + R() * 40, 0.4 + R() * 0.4, 0.09); if (R() < 0.5) voice(o, t + 0.55, 210 + R() * 30, 0.3, 0.07); },
    man(o, t) { voice(o, t, 115 + R() * 30, 0.4 + R() * 0.4, 0.1); if (R() < 0.5) voice(o, t + 0.55, 120 + R() * 20, 0.35, 0.08); }, laugh(o, t) { const f = 140 + R() * 80; for (let k = 0; k < 4; k++) voice(o, t + k * 0.16, f * (1 - k * 0.04), 0.12, 0.07); },
    quern(o, t) { const f = hiss(o, t, 0.5, "bandpass", 500, 1.2, 0.12, 0.08); f.frequency.linearRampToValueAtTime(900, t + 0.45); }, slap(o, t) { hiss(o, t, 0.06, "lowpass", 900, 1, 0.3, 0.001); tone(o, t, "sine", 90, 60, 0.08, 0.25, 0.002); },
    clink(o, t) { for (const [f, v] of [[1400, 0.06], [2210, 0.04]]) tone(o, t, "sine", f, f * 0.99, 0.18, v, 0.001); }, oar(o, t) { hiss(o, t, 0.35, "lowpass", 1100, 0.7, 0.14, 0.05); }, creak(o, t) { tone(o, t, "sawtooth", 180 + R() * 60, 150, 0.5, 0.025, 0.08, filt("bandpass", 700, 6)); },
    gurgle(o, t) { for (let k = 0, n = 1 + (R() * 3 | 0); k < n; k++) { const s = t + k * (0.05 + R() * 0.12), f = 300 + R() * 500; tone(o, s, "sine", f, f * (1.6 + R()), 0.06 + R() * 0.05, 0.05, 0.004); } },
    splash(o, t) { hiss(o, t, 0.25, "lowpass", 1600, 0.7, 0.2, 0.002); for (let k = 0; k < 3; k++) tone(o, t + 0.04 + R() * 0.12, "sine", 600 + R() * 600, 1400 + R() * 800, 0.05, 0.04, 0.002); } };
  const SVOL = { sparrow: 0.45, crow: 0.6, hoopoe: 0.55, swift: 0.35, warbler: 0.6, francolin: 0.8, heron: 0.6, egret: 0.5, kingfisher: 0.55, beeeater: 0.45, frog: 0.5, sheep: 0.6, goat: 0.6, cow: 0.9, dog: 0.55, donkey: 0.9 };
  function call(kind, x, y, z, vol = 1, ref = 6) { if (!ctx || muted) return; const t = ctx.currentTime + 0.02; if (SAMPLES.has(kind)) return void SAMPLES.play(ctx, kind, at(x, y, z, vol * (SVOL[kind] ?? 0.6), ref), t); if (CALLS[kind]) CALLS[kind](at(x, y, z, vol, ref), t); }
  function init() { if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; } try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    SAMPLES.load(ctx).then(() => { for (const k of ["lapping", "palms"]) { const g = gain(0); g.connect(outBus); SAMPLES.loop(ctx, k, g); beds["rec_" + k] = g; } });
    WHITE = buf(3, d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }); BROWN = buf(4, d => { let l = 0; for (let i = 0; i < d.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } });
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; master = gain(0.85); master.connect(comp); comp.connect(ctx.destination);
    outLP = filt("lowpass", 18000, 0.5); outBus = gain(1); chain(outBus, outLP, master);
    const verb = ctx.createConvolver(); verb.buffer = buf(2.2, (d, sr) => { for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.55)); }); verbSend = gain(0); outLP.connect(verbSend); chain(verbSend, verb, master);
    const bed = (src, ...fs) => { const g = gain(0); chain(src, ...fs, g, outBus); return g; };
    // the river: the hiss and rush of the current, its low roar, the lap of water on the quay
    beds.river = bed(loop(WHITE, 0.9), filt("bandpass", 1900, 1.6)); beds.riverLow = bed(loop(BROWN, 0.9), filt("lowpass", 180)); beds.lap = bed(loop(BROWN, 1.8), filt("bandpass", 520, 2.5));
    beds.wind = bed(loop(BROWN, 0.7), filt("lowpass", 420)); beds.palms = bed(loop(WHITE), filt("bandpass", 3400, 0.5)); beds.reeds = bed(loop(WHITE, 1.1), filt("highpass", 2500));
    beds.murmur = bed(loop(WHITE, 0.8), filt("bandpass", 520, 1.4), filt("peaking", 1300, 1)); beds.murmur2 = bed(loop(BROWN, 1.3), filt("bandpass", 260, 1.2)); }
  const set = (g, v, k = 0.4) => g.gain.setTargetAtTime(v, ctx.currentTime, k);
  function spot(minR, maxR, ok, tries = 8) { for (let k = 0; k < tries; k++) { const a = R() * TAU, r = minR + R() * (maxR - minR), x = P_.x + Math.cos(a) * r, z = P_.z + Math.sin(a) * r; if (!ok || ok(x, z)) return [x, z]; } return null; }
  function step(dt) { if (!ctx || dt <= 0) return; master.gain.setTargetAtTime(muted ? 0 : 0.85, ctx.currentTime, 0.1);
    camera.getWorldPosition(P); camera.getWorldQuaternion(_q); F.set(0, 0, -1).applyQuaternion(_q); U.set(0, 1, 0).applyQuaternion(_q); const L = ctx.listener;
    if (L.positionX) { L.positionX.value = P.x; L.positionY.value = P.y; L.positionZ.value = P.z; L.forwardX.value = F.x; L.forwardY.value = F.y; L.forwardZ.value = F.z; L.upX.value = U.x; L.upY.value = U.y; L.upZ.value = U.z; } else { L.setPosition(P.x, P.y, P.z); L.setOrientation(F.x, F.y, F.z, U.x, U.y, U.z); }
    const x = P_.x, z = P_.z, y = P_.y, bw = bankW(z), dWater = Math.min(Math.abs(x - bw), Math.abs(x - riverX(z) - RIVER_HW)), lu = landUse(x, z), city = lu === "city", hall = inRoom("T3", x, z) || inRoom("T4", x, z);
    let roofed = false; { const L2 = SURF_GRID.get(sgKey(Math.floor(x / 20), Math.floor(z / 20))); if (L2) for (const S of L2) if (x >= S.x0 && x <= S.x1 && z >= S.z0 && z <= S.z1 && surfTop(S, x, z) > y + 1.8) { roofed = true; break; } }
    outLP.frequency.setTargetAtTime(roofed ? 1400 : 18000, ctx.currentTime, 0.2); set(verbSend, hall ? 0.6 : 0, 0.3);
    // the river is loud at the quay, a steady rush on the bluff above, faint in the town's lanes; the town's walls shelter it
    const rv = Math.exp(-Math.max(0, dWater - 3) / 60) * (city ? 0.35 : 1) * (y > 8 && !city ? 0.8 : 1); set(beds.river, 0.025 * rv, 0.8); set(beds.riverLow, 0.02 * rv, 0.8); set(beds.lap, beds.rec_lapping ? 0 : dWater < 12 ? 0.05 * (0.6 + 0.4 * Math.sin(ctx.currentTime * 1.3) * Math.sin(ctx.currentTime * 0.47)) : 0, 0.3); if (beds.rec_lapping) set(beds.rec_lapping, 0.55 * Math.exp(-Math.max(0, dWater - 2) / 14) * (roofed ? 0.3 : 1), 0.4);
    if (rv > 0.15 && R() < dt * 3 * rv) { const gx = bankW(z) + 2 + R() * 25, gz = z + (R() - 0.5) * 60; call("gurgle", gx, 0.1, gz, 0.6 * rv, 4); }
    gustT -= dt; if (gustT <= 0) { gustT = 1.5 + R() * 4; gust = 0.35 + R() * 0.65; } const open = city ? 0.4 : 1;
    let palms = 0; if (palmCrowns.count) for (const [px, pz] of PALMS_NEAR()) if (Math.abs(px - x) < 50 && Math.abs(pz - z) < 50) palms++;
    set(beds.wind, (0.05 + (y > 15 ? 0.04 : 0)) * open * gust, 1.2); if (beds.rec_palms) { set(beds.palms, 0, 0.8); set(beds.rec_palms, Math.min(0.3, palms * 0.02) * (0.5 + 0.5 * gust) * (roofed ? 0.3 : 1), 1.2); } else set(beds.palms, Math.min(0.06, palms * 0.004) * gust, 0.8); set(beds.reeds, lu === "reeds" || dWater < 25 ? 0.02 * gust : 0, 0.8);
    let near = 0; for (const A of AG) if (A.shown && Math.abs(A.x - x) < 30 && Math.abs(A.z - z) < 30) near++; const mur = Math.min(1, near / 12); set(beds.murmur, 0.05 * mur, 0.3); set(beds.murmur2, 0.04 * mur, 0.3);
    const roll = rate => R() < rate * dt, bird = (kind, rate, ok, vol = 1, h = 4) => { if (roll(rate)) { const s = spot(12, 90, ok); if (s) call(kind, s[0], terrainH(s[0], s[1]) + h * (0.5 + R()), s[1], vol); } };
    const nearRiver = (sx, sz) => Math.abs(sx - bankW(sz)) < 60 || Math.abs(sx - riverX(sz) - RIVER_HW) < 60;
    const reedy = Math.max(rv, lu === "reeds" ? 1 : 0), fields = lu === "barley" || lu === "fallow" || lu === "steppe" ? 1 : 0;
    bird("sparrow", 0.12 * (city ? 1 : 0.4), null, 1, 3); bird("crow", 0.012, null, 1, 10); bird("swift", city ? 0.04 : 0.015, null, 1, 25); bird("hoopoe", city ? 0.004 : 0.008, null, 1, 1.5);
    bird("beeeater", 0.02 * rv, nearRiver, 1, 20); bird("kingfisher", 0.025 * rv, nearRiver, 1, 1.5); bird("heron", 0.01 * rv, nearRiver, 1, 2); bird("egret", 0.008 * rv, nearRiver, 1, 3);
    bird("warbler", 0.08 * reedy, nearRiver, 1, 1.5); bird("frog", 0.04 * reedy, nearRiver, 1, 0.1); bird("francolin", 0.012 * (city ? 0.1 : fields + 0.3), null, 1, 0.5);
    // the animals: the nearest of each kind calls now and then
    if (roll(0.025)) { const DL = Object.keys(KIT).filter(k => k.startsWith("b:donkey")).flatMap(k => KIT[k].list); const D = DL.reduce((b, p) => !b || Math.hypot(p[0] - x, p[2] - z) < Math.hypot(b[0] - x, b[2] - z) ? p : b, null); if (D && Math.hypot(D[0] - x, D[2] - z) < 150) call("donkey", D[0], D[1] + 1.3, D[2], 1); }
    if (roll(0.05)) { const F2 = FLOCKS.find(([fx, fz]) => Math.hypot(fx - x, fz - z) < 120); if (F2) call(R() < 0.6 ? "sheep" : "goat", F2[0] + (R() - 0.5) * 20, terrainH(F2[0], F2[1]) + 0.6, F2[1] + (R() - 0.5) * 20); }
    if (city && roll(0.012)) { const s = spot(20, 90); if (s) call("dog", s[0], terrainH(s[0], s[1]) + 0.6, s[1]); }
    // people: someone near you speaks; in the inn, talk and laughter; querns in the courtyards; dough slapped on the ovens
    if (roll(0.6 * Math.min(1, near / 6))) { let pick = null; for (let k = 0; k < 6 && !pick; k++) { const A = AG[(R() * AG.length) | 0]; if (A && A.shown && Math.hypot(A.x - x, A.z - z) < 35) pick = A; } if (pick) call(pick.role === "child" ? "child" : pick.role === "woman" ? "woman" : "man", pick.x, pick.y + 1.5, pick.z, 1, 3); }
    if (city && roll(0.3)) { const A = AG.find(B => B.shown && (B.kind === "kneel" || B.kind === "knead") && Math.hypot(B.x - x, B.z - z) < 40); if (A) call(A.kind === "kneel" ? "quern" : "slap", A.x, A.y + 0.4, A.z, 0.8, 3); }
    if (rv > 0.3 && roll(0.25)) { const B = BOATS[(R() * BOATS.length) | 0]; if (Math.hypot(B.x - x, B.z - z) < 90) call(B.small ? "oar" : "creak", B.x, 1, B.z, 0.8, 4); }
    last = [x, z]; }
  return { init, step, call, context: () => ctx, get muted() { return muted; }, set muted(v) { muted = v; } }; })();
const PALMS_NEAR = (() => { let cache = [], at = [1e9, 1e9]; return () => { if (Math.hypot(P_.x - at[0], P_.z - at[1]) > 30) { at = [P_.x, P_.z]; cache = PALMS.concat(PALMS_AT.map(([x, z]) => [x, z, 1])).filter(([x, z]) => Math.abs(x - P_.x) < 60 && Math.abs(z - P_.z) < 60); } return cache; }; })();

