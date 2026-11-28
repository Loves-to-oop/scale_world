
// ---------- the water: a ribbon along each river, with ripples drifting downstream and the sky reflected in it ----------
const PMREM = new THREE.PMREMGenerator(renderer);
{ const envScene = new THREE.Scene(); const sk = SKY.clone(); sk.material = SKY.material.clone(); sk.material.fog = false; envScene.add(sk); envScene.add(new THREE.HemisphereLight(0xffffff, 0x445544, 1)); scene.environment = PMREM.fromScene(envScene, 0.04).texture; }
groundMat.envMapIntensity = 0.25;
const WATER_NRM = texOf((g, w, h) => { const img = g.createImageData(w, h), r = mulberry(11), hgt = new Float32Array(w * h); for (let o = 0; o < 5; o++) { const f = 4 << o, a = 1 / (o + 1); const px = [], ph = []; for (let k = 0; k < 6; k++) { px.push(r() * 6.28); ph.push(r() * 6.28); } for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let k = 0; k < 3; k++) v += Math.sin((x * Math.cos(px[k]) + y * Math.sin(px[k])) / w * 6.283 * f + ph[k]); hgt[y * w + x] += v * a; } }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, dx = hgt[y * w + (x + 1) % w] - hgt[i], dy = hgt[((y + 1) % h) * w + x] - hgt[i]; img.data[i * 4] = 128 - dx * 40; img.data[i * 4 + 1] = 128 - dy * 40; img.data[i * 4 + 2] = 255; img.data[i * 4 + 3] = 255; } g.putImageData(img, 0, 0); }, 256, 256);
WATER_NRM.colorSpace = THREE.NoColorSpace; WATER_NRM.repeat.set(1, 1);
const waterMat = new THREE.MeshStandardMaterial({ color: 0x4a6a64, roughness: 0.14, metalness: 0.15, normalMap: WATER_NRM, normalScale: new THREE.Vector2(0.25, 0.25), envMapIntensity: 1.7 });
// never draw water where you are looking at the inside of the canoe (the hull sits below the waterline, as a real one does)
const noWaterInCanoe = m => { m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.NotEqualStencilFunc; m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.KeepStencilOp; return m; }; noWaterInCanoe(waterMat);
function ribbon(nodes, i0, i1, extra, lift) { const pos = [], uv = [], idx = []; let k = 0;
  for (let i = i0; i <= i1; i++) { const n = nodes[i]; if (!n) break; const hw = n.w / 2 + extra; for (const s of [-1, 1]) { pos.push(n.x + -n.tz * hw * s, n.wl + lift, n.z + n.tx * hw * s); uv.push((s * hw) / 14, -((n.s || 0) + i * (n.trib ? DS : 0)) / 14); } if (k > 0) { const a = (k - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } k++; }
  if (k < 2) return null; const cx = pos[0], cz = pos[2]; for (let i = 0; i < pos.length; i += 3) { pos[i] -= cx; pos[i + 2] -= cz; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, waterMat); place(m, cx, cz); return m; }
const WCHUNK = 25, WATERS = new Map();
function updateWater(s) { const c0 = Math.floor((s - 500) / (WCHUNK * DS)), c1 = Math.floor((s + 1400) / (WCHUNK * DS));
  for (const [k, m] of WATERS) if (typeof k === "number" && (k < c0 || k > c1)) { WORLD.remove(m); m.geometry.dispose(); WATERS.delete(k); }
  for (let c = Math.max(0, c0); c <= c1; c++) if (!WATERS.has(c)) { const m = ribbon(NODES, c * WCHUNK, c * WCHUNK + WCHUNK, 3, 0); if (m) WATERS.set(c, m); }
  for (const T of TRIBS) { const key = "t" + T.f.s; const near = Math.abs(T.f.s - s) < 1800; if (near && !WATERS.has(key)) { const start = T.nodes.findIndex(n => { const q = riverAt(n.x, n.z, 4); return !q || q.n.trib || q.dist > 0; }); const m = ribbon(T.nodes, Math.max(0, Math.floor(nodeAt(T.f.s).w / 2 / DS) - 1), T.nodes.length - 1, 3, 0.03); if (m) WATERS.set(key, m); } else if (!near && WATERS.has(key)) { const m = WATERS.get(key); WORLD.remove(m); m.geometry.dispose(); WATERS.delete(key); } } }
// the water at a point: its level, and the current (faster mid-channel, slower near the banks)
function waterAt(x, z) { const q = riverAt(x, z, 2); if (!q) return { y: GEN.wl, cx: 0, cz: 0, q }; const n = q.n, t = clampN(Math.abs(q.lat) / (n.w / 2), 0, 1), sp = n.v * (1.15 - 0.9 * t * t * t); return { y: n.wl, cx: n.tx * sp, cz: n.tz * sp, q }; }
