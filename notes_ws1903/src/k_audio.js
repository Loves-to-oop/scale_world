
// ---------- sound: the crack of the bat, the pop of the glove, and the crowd (made from noise, nothing recorded) ----------
const AUD = { L: null };
function audioInit() { if (AUD.L) { AUD.L.context.resume(); return; } const L = new THREE.AudioListener(); camera.add(L); AUD.L = L; const ctx = L.context, sr = ctx.sampleRate;
  const buf = (sec, f) => { const b = ctx.createBuffer(1, Math.floor(sr * sec), sr), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = f(i / sr); return b; };
  AUD.crack = buf(0.3, t => (Math.random() * 2 - 1) * Math.exp(-t * 70) * 0.9 + Math.sin(2 * Math.PI * 1150 * t) * Math.exp(-t * 32) * 0.45 + Math.sin(2 * Math.PI * 640 * t) * Math.exp(-t * 24) * 0.3);
  AUD.pop = buf(0.2, t => Math.sin(2 * Math.PI * 170 * t) * Math.exp(-t * 38) * 0.8 + (Math.random() * 2 - 1) * Math.exp(-t * 90) * 0.5);
  let last = 0; const noise = (sec, k) => buf(sec, () => (last += ((Math.random() * 2 - 1) - last) * k));
  const loop = (b, freq, type, vol) => { const a = new THREE.Audio(L); a.setBuffer(b); a.setLoop(true); a.setVolume(vol); const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; a.setFilter(f); a.play(); return a; };
  AUD.murmur = loop(noise(5, 0.12), 900, "lowpass", 0.08); AUD.roar = loop(noise(5, 0.3), 750, "bandpass", 0); }
function sfx(kind, pos, vol = 1) { if (!AUD.L || !AUD[kind]) return; const a = new THREE.PositionalAudio(AUD.L); a.setBuffer(AUD[kind]); a.setRefDistance(kind === "crack" ? 18 : 8); a.setVolume(vol); const o = new THREE.Object3D(); o.position.copy(pos); o.add(a); scene.add(o); a.play(); setTimeout(() => { scene.remove(o); try { a.disconnect(); } catch (e) {} }, 1200); }
function audioFrame() { if (!AUD.roar) return; const inside = CROWD.g.visible; AUD.roar.setVolume((inside ? 0.7 : 0.15) * GAME.cheer); AUD.murmur.setVolume(inside ? 0.09 : 0.04); }
