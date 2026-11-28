
// ---------- the land: height and colour anywhere, from the distance to the river ----------
// In the channel the bed dips to the river's depth; out of it, a bank (low and sandy on the inside of a bend, a steep cut bank on the outside), then the
// flood plain, then the valley sides rising into hills, or limestone bluffs in bluff country. Towns sit on a flat terrace above the floods.
const COL = { sand: new THREE.Color(0xc8b48a), mud: new THREE.Color(0x6e5a40), grass: new THREE.Color(0x6a8a3e), grass2: new THREE.Color(0x7a9448), forest: new THREE.Color(0x3a5228), pine: new THREE.Color(0x2c4226), corn: new THREE.Color(0x5c8a2e), soy: new THREE.Color(0x8aa848), stubble: new THREE.Color(0xb8a470), rock: new THREE.Color(0x9a948a), bed: new THREE.Color(0x4e4434), town: new THREE.Color(0x7a9450), prairie: new THREE.Color(0x9a9a52), swamp: new THREE.Color(0x3e4a2e) };
const _fC = new THREE.Color();
function townAt(n, lat) { let m = 0, F = null; for (const f of FEATS) { if ((f.type !== "town" && f.type !== "city") || Math.abs(n.s - f.s) > f.len / 2 + 150) continue; if (!f.both && Math.sign(lat) !== f.side) continue; const k = smooth(f.len / 2 + 150, f.len / 2, Math.abs(n.s - f.s)); if (k > m) { m = k; F = f; } } return [m, F]; }
function islandAt(n, lat) { for (const f of FEATS) { if (f.type !== "island" || Math.abs(n.s - f.s) > f.len / 2) continue; const u = (n.s - f.s) / (f.len / 2), v = (lat - f.off) / (f.wid / 2), r = u * u + v * v; if (r < 1) return 1 - r; } return 0; }
function landAt(x, z) { const q = riverAt(x, z, 4); if (!q) return { y: GEN.wl + 20, col: COL.forest, q: null, e: 999 };
  const n = q.n, edge = n.w / 2, e = q.dist - edge, reg = regionAt(n.s).kind, inner = Math.sign(q.lat) === -Math.sign(n.kap) && Math.abs(n.kap) > 0.0004, nz = fbm(x / 60, z / 60, 3);
  let y, col;
  const isl = n.trib ? 0 : islandAt(n, q.lat);
  if (e < 0) { const t = q.dist / edge; y = n.wl - Math.max(0.25, n.depth * (1 - t * t) * (inner ? 0.6 : 1)); col = COL.bed; if (isl > 0) { y = n.wl + Math.min(2.2, isl * 6) - 0.4 + nz * 0.3; col = isl < 0.15 ? COL.sand : COL.grass; } return { y, col, q, e, isl }; }
  const bankH = (1.2 + Math.min(3, n.w / 80)) * (inner ? 0.45 : 1.3), bankW = inner ? 10 + n.w * 0.15 : 3.5;
  y = n.wl + bankH * smooth(0, bankW, e) + 0.4 * nz * smooth(0, 10, e);
  const fp = 30 + n.w * 1.2, hill = reg === "bluffs" ? 0 : reg === "prairie" || reg === "farm" ? 14 : reg === "swamp" ? 2 : 28;
  y += hill * smooth(fp, fp + 260, e) * (0.55 + 0.45 * fbm(x / 500, z / 500, 3)) + 8 * fbm(x / 1100, z / 1100, 2) * smooth(fp, fp + 400, e);
  if (reg === "bluffs" && Math.sign(q.lat) === (vnoise(n.s / 2500, 2) > 0 ? 1 : -1)) { const b = smooth(6, 22, e); y += b * (35 + 20 * vnoise(n.s / 400, 5)); if (b > 0.05 && b < 0.95) col = COL.rock; }
  const [tm, tf] = n.trib ? [0, null] : townAt(n, q.lat); if (tm > 0 && e > 2) { const terrace = n.wl + bankH + 2.2 + (tf && tf.type === "city" ? 2 : 0); y = lerpN(y, Math.max(terrace, y * 0.2 + terrace * 0.8), tm * smooth(2, 14, e)); }
  if (!col) { if (e < bankW * 0.7 && inner) col = COL.sand; else if (e < 2.5) col = COL.mud; else if (tm > 0.3) col = COL.town;
    else if (reg === "farm" && e > fp * 0.6) { const ci = Math.floor(x / 140 + 0.3 * vnoise(z / 300, 1)), cj = Math.floor(z / 140), h = hash2(ci, cj); col = h < 0.18 ? COL.forest : h < 0.5 ? COL.corn : h < 0.82 ? COL.soy : COL.stubble; if (col !== COL.forest) { const rows = Math.sin((h < 0.5 ? x : z) * 2.2) * 0.04; col = _fC.copy(col).offsetHSL(0, 0, rows).clone(); } }
    else if (reg === "prairie") col = vnoise(x / 80, z / 80) > 0.35 ? COL.forest : COL.prairie; else if (reg === "swamp") col = COL.swamp; else if (reg === "pine" || reg === "birch") col = COL.pine; else col = (forestAt(x, z, q, e, reg) > 0.5 ? COL.forest : COL.grass2); }
  return { y, col, q, e, tm }; }
// how likely trees are here (0..1)
function forestAt(x, z, q, e, reg) { if (!q || e < 1.5) return 0; const nz = vnoise(x / 120, z / 120); let p = { oakhickory: 0.85, bottomland: 0.9, pine: 0.9, birch: 0.85, farm: 0.15, prairie: 0.12, bluffs: 0.75, swamp: 0.8 }[reg] + nz * 0.35;
  if (reg === "farm") p += e < 40 ? 0.7 : 0; return clampN(p, 0, 1); }

// ---------- terrain tiles around you, finer near and coarser far; built a few at a time ----------
const TILE = 192, TILES = new Map(), TQ = [];
// a detail texture over the land: grass blades, soil and pebbles, tiled about every 6 m and tinted by the colour of the ground there
const GROUND_TEX = (() => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"), r = mulberry(31); g.fillStyle = "#e4e4dc"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 9000; i++) { const v = 170 + r() * 85; g.fillStyle = `rgba(${v},${v},${v * 0.95},0.5)`; g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2); } for (let i = 0; i < 2600; i++) { const x = r() * 256, y = r() * 256, v = 150 + r() * 105; g.strokeStyle = `rgba(${v * 0.9},${v},${v * 0.8},0.55)`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - 3 - r() * 6); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.repeat.set(32, 32); return t; })();
const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: GROUND_TEX, roughness: 0.95, metalness: 0 });
function buildTile(i, j, segs) { const g = new THREE.PlaneGeometry(TILE, TILE, segs, segs).rotateX(-Math.PI / 2), p = g.attributes.position, cols = new Float32Array(p.count * 3), wx0 = (i + 0.5) * TILE, wz0 = (j + 0.5) * TILE;
  for (let k = 0; k < p.count; k++) { const x = p.getX(k) + wx0, z = p.getZ(k) + wz0, L = landAt(x, z); let y = L.y; if (segs < 40 && L.q && (L.col === COL.forest || L.col === COL.pine || L.col === COL.swamp)) y += 13 * smooth(6, 30, L.e) * (0.8 + 0.25 * vnoise(x / 25, z / 25)); p.setY(k, y); const c = L.col, sh = 0.04 * vnoise(x / 9, z / 9); cols[k * 3] = c.r + sh; cols[k * 3 + 1] = c.g + sh; cols[k * 3 + 2] = c.b + sh; }
  g.setAttribute("color", new THREE.BufferAttribute(cols, 3)); g.computeVertexNormals(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, groundMat); m.receiveShadow = false; place(m, wx0, wz0); return m; }
function updateTiles(cx, cz, budgetMs = 6) { const R = 1050, NEAR = 330, ci = Math.floor(cx / TILE), cj = Math.floor(cz / TILE), rr = Math.ceil(R / TILE), want = new Map();
  for (let di = -rr; di <= rr; di++) for (let dj = -rr; dj <= rr; dj++) { const i = ci + di, j = cj + dj, tx = (i + 0.5) * TILE, tz = (j + 0.5) * TILE, d = Math.hypot(tx - cx, tz - cz) - TILE * 0.7; if (d > R) continue; want.set(i + "," + j, { i, j, segs: d < NEAR ? 48 : 16, d }); }
  for (const [k, t] of TILES) if (!want.has(k)) { WORLD.remove(t.m); t.m.geometry.dispose(); TILES.delete(k); }
  const todo = [...want.entries()].filter(([k, w]) => { const t = TILES.get(k); return !t || t.segs !== w.segs; }).sort((a, b) => a[1].d - b[1].d), t0 = performance.now();
  for (const [k, w] of todo) { const old = TILES.get(k), m = buildTile(w.i, w.j, w.segs); if (old) { WORLD.remove(old.m); old.m.geometry.dispose(); } TILES.set(k, { m, segs: w.segs }); if (performance.now() - t0 > budgetMs) break; }
  return todo.length; }
