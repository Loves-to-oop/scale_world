// boston_sound.js -- the sounds of Boston on the Lord's Day (recorded sounds only; boston1706_data/sounds: make_sounds.py, credits.json).
// The meetinghouse bell before each meeting (about nine and a quarter past one: inferred, like the meeting hours), the wind, water at the shore
// and the wharves, timbers creaking near the ships, gulls over the harbour, crows, blue jays and chickadees, a newborn crying near a baby carried
// to meeting. No footsteps. Built into boston1706.html after boston_people.js, with B_SOUNDS (the clips as data URLs).
const SND = { ctx: null, buf: {}, beds: {}, t: {}, water: 0, probe: 0 };
const BELLS = ["oldsouth", "firstchurch", "northchurch", "brattle", "queenschapel"];   // the meetinghouses with a bell or a turret for one
initSound = async () => {
  if (SND.ctx || typeof B_SOUNDS === "undefined") return; const ctx = SND.ctx = new (window.AudioContext || window.webkitAudioContext)(); SND.master = ctx.createGain(); SND.master.gain.value = 0.9; SND.master.connect(ctx.destination);
  await Promise.all(Object.entries(B_SOUNDS).map(async ([k, url]) => { try { const b = Uint8Array.from(atob(url.split(",")[1]), c => c.charCodeAt(0)).buffer; SND.buf[k] = await ctx.decodeAudioData(b); } catch (e) { console.warn("sound", k, e); } }));
  for (const k of ["wind_0", "wind_light_0", "water_0", "bell_0"]) { if (!SND.buf[k]) continue; const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = SND.buf[k]; s.loop = true; g.gain.value = 0; s.connect(g).connect(p).connect(SND.master); s.start(0, Math.random() * s.buffer.duration); SND.beds[k] = { g, p }; }
  if (ctx.state === "suspended") ctx.resume(); };
function sndOne(kind, gain, pan = (Math.random() - 0.5) * 1.4, rate = 1) { const L = Object.keys(SND.buf).filter(k => k.startsWith(kind + "_")); if (!L.length) return; const ctx = SND.ctx, s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner();
  s.buffer = SND.buf[L[Math.floor(Math.random() * L.length)]]; s.playbackRate.value = rate * (0.96 + Math.random() * 0.08); g.gain.value = gain; p.pan.value = clampN(pan, -1, 1); s.connect(g).connect(p).connect(SND.master); s.start(); }
const sndPan = (x, z) => { const a = Math.atan2(-(x - FOC.x), -(z - FOC.z)) - headingYaw(); return -Math.sin(a); };   // right of where you face is positive
function sndBed(k, v, pan = 0) { const B = SND.beds[k]; if (!B) return; B.g.gain.setTargetAtTime(v, SND.ctx.currentTime, 0.4); B.p.pan.setTargetAtTime(pan, SND.ctx.currentTime, 0.2); }
function updateSound(dt) {
  if (!SND.ctx) return; const muted = !started || RATES[rateI][0] > 60, t = tHour;
  // how much open water is round you (probed now and then): the lapping of the water and the gulls
  if ((SND.probe -= dt) <= 0) { SND.probe = 0.6; let w = 0, n = 0; for (const r of [25, 60]) for (let a = 0; a < 12; a++) { n++; if (!isLand(FOC.x + Math.cos(a * 0.524) * r, FOC.z + Math.sin(a * 0.524) * r)) w += r < 30 ? 1.5 : 1; } SND.water = Math.min(1, w / n * 1.6) * (onWharf(FOC.x, FOC.z) ? 1.3 : 1); }
  const up = clampN((ME.y - 5) / 30, 0, 1);   // more wind on the hills and at the shore
  sndBed("wind_0", muted ? 0 : 0.16 + 0.3 * up + 0.12 * SND.water); sndBed("wind_light_0", muted ? 0 : 0.22); sndBed("water_0", muted ? 0 : 0.55 * SND.water);
  // the bell of the nearest meetinghouse, rung before the meetings
  const ringing = (t > 8.98 && t < 9.45) || (t > 13.15 && t < 13.48); let bd = 1e9, bx = 0, bz = 0; for (const id of BELLS) { const M = MH[id]; if (!M) continue; const d = Math.hypot(M.x - FOC.x, M.z - FOC.z); if (d < bd) { bd = d; bx = M.x; bz = M.z; } }
  sndBed("bell_0", muted || !ringing ? 0 : 0.9 / (1 + bd / 60), sndPan(bx, bz) * 0.8);
  if (muted) return;
  const T = SND.t, due = (k, lo, hi) => { T[k] = (T[k] ?? lo + Math.random() * (hi - lo)) - dt; if (T[k] > 0) return false; T[k] = lo + Math.random() * (hi - lo); return true; };
  if (SND.water > 0.15 && due("gull", 5, 16)) sndOne("gull", 0.2 + 0.3 * SND.water * Math.random());
  if (due("crow", 10, 30)) sndOne("crow", 0.12 + Math.random() * 0.18);
  if (SND.water < 0.6 && due("jay", 14, 40)) sndOne("jay", 0.1 + Math.random() * 0.12);
  if (SND.water < 0.6 && due("chickadee", 9, 26)) sndOne("chickadee", 0.08 + Math.random() * 0.1);
  if (SND.water > 0.3 && due("creak", 6, 18)) { let near = 1e9; for (const W of WHARVES) near = Math.min(near, Math.hypot((W.x0 + W.x1) / 2 - FOC.x, W.z - FOC.z)); if (near < 150) sndOne("creak", 0.35 / (1 + near / 40)); }
  if (typeof VIS !== "undefined" && due("baby", 9, 26)) { let best = null; for (const e of VIS) if (e.m.baby && e.d2 < 400 && (!best || e.d2 < best.d2)) best = e; if (best) sndOne("baby", 0.5 / (1 + Math.sqrt(best.d2) / 5), sndPan(best.x, best.z)); } }
