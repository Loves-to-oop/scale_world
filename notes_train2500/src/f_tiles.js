// ---------- the countryside, generated 1 km square by 1 km square around the train ----------
const TILE = 1000, TR = IS_HEADSET ? 2 : 3, TILES = new Map();
function nearTown(x, z) { for (const T of TOWNS) { const d = Math.hypot(x - T.x, z - T.z); if (d < T.r + 200) return T; } return null; }
const clearOfLine = (x, z, m = 35) => { const rn = routeNear(x, z); return !rn || rn.d > m; };
function village(K, cx, cz, x0, z0, zn, r, n) { const egypt = zn === "egypt" || zn === "delta", stone = zn === "levant";
  for (let q = 0; q < n; q++) { const a = r() * 6.28, d = 8 + Math.sqrt(r()) * (14 + n * 2.2), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, h = terrainH(x, z); if (h < 0.5 || !clearOfLine(x, z) || riverD(x, z, 400) < 20) continue;
    const w = 4 + r() * 4, dd = 4 + r() * 5, hh = 2.4 + r() * 0.8, ry = Math.round((a + (r() - 0.5) * 0.3) / (Math.PI / 2)) * Math.PI / 2 + (r() - 0.5) * 0.2;
    if (zn === "sumer" && r() < 0.3) { K.add("vault", "reed", x - x0, h, z - z0, w * 0.8, hh * 1.3, dd * 1.4, ry); continue; }   // a reed house, barrel-vaulted on bundles of reeds
    K.add("box", stone ? "stone" : egypt && r() < 0.6 ? "plaster" : "wall", x - x0, h - 0.3, z - z0, w, hh + 0.3, dd, ry, stone ? 0xd8d0c0 : egypt ? 0xf4ecdc : [0xe0cca8, 0xd4bc96, 0xe8d6b4][(r() * 3) | 0]);
    if (r() < 0.35) K.add("box", "wall", x - x0 + Math.cos(ry) * w * 0.7, h - 0.3, z - z0 - Math.sin(ry) * w * 0.7, w * 0.8, 1.5, dd * 1.2, ry, 0xd0bc98);   // a courtyard wall
    if (r() < 0.5) person(K, x - x0 + 2.5, h, z - z0 + 2.5, r() * 6.28, zn, r); }
  if (egypt || zn === "sumer" || zn === "euphrates") for (let q = 0; q < 10; q++) { const a = r() * 6.28, d = 20 + r() * 70, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, h = terrainH(x, z); if (h > 0.5 && clearOfLine(x, z)) K.add("palm", "leaf", x - x0, h, z - z0, 0.75 + r() * 0.55, 0.75 + r() * 0.55, 0.75 + r() * 0.55, r() * 6, 0x5a7a3a); } }
function genTile(ti, tj) { const r = seeded(ti * 7919 + tj * 104729 + 11), x0 = ti * TILE, z0 = tj * TILE, K = new Kit(), zn = zoneOf(x0 + 500, z0 + 500), wetC = wetland(x0 + 500, z0 + 500);
  const pt = () => { const x = x0 + r() * TILE, z = z0 + r() * TILE; return [x, z, terrainH(x, z)]; };
  // trees: palm groves along water; olives and oaks in the Levant, cedars on the mountains; tamarisk and acacia in the dry lands; sycamore figs in Egypt
  for (let k = 0; k < (IS_HEADSET ? 140 : 220); k++) { const [x, z, h] = pt(); if (h < 0.5 || nearTown(x, z) || !clearOfLine(x, z, 25) || riverD(x, z, 300) < 8) continue; const wet = wetland(x, z);
    if (wet > 0.1) { const grove = sstepN(fbm(x / 1400 + 9, z / 1400, 3), 0.55, 0.66); if (r() < grove * wet) K.add("palm", "leaf", x - x0, h, z - z0, 0.7 + r() * 0.6, 0.7 + r() * 0.6, 0.7 + r() * 0.6, r() * 6, 0x5a7a3a); else if ((zn === "egypt" || zn === "delta") && r() < 0.03 * wet) { K.add("trunk", "wood", x - x0, h, z - z0, 1.4, 3, 1.4); K.add("tree", "leaf", x - x0, h + 5, z - z0, 4.5, 3.2, 4.5, r() * 6, 0x3e5a2a); } }
    else if (zn === "levant") { const forest = sstepN(fbm(x / 5000 + 31, z / 5000 - 7, 4), 0.48, 0.62); if (h > 1100 && h < 1900 && r() < 0.5 + forest * 0.4) K.add("cedar", "leaf", x - x0, h - 0.5, z - z0, 6 + r() * 4, 14 + r() * 10, 6 + r() * 4, r() * 6, 0x2e4426); else if (r() < 0.25 + forest * 0.6) { const olive = h < 600 && r() < 0.5; K.add("trunk", "wood", x - x0, h, z - z0, olive ? 1.2 : 1, olive ? 1.6 : 3, olive ? 1.2 : 1); K.add("tree", "leaf", x - x0, h + (olive ? 2.6 : 4.5), z - z0, olive ? 2.6 : 3.4, olive ? 1.8 : 2.8, olive ? 2.6 : 3.4, r() * 6, olive ? 0x7a8a62 : 0x3e5a2c); } }
    else if (r() < (zn === "sinai" ? 0.012 : 0.03)) { K.add("trunk", "wood", x - x0, h, z - z0, 0.8, 1.5, 0.8); K.add("tree", "leaf", x - x0, h + 2.2, z - z0, 2.6, 1.0, 2.6, r() * 6, 0x6a7a4a); } }   // acacia or tamarisk
  // a village, more often where there is water to farm with
  const [cx, cz, ch] = pt(); const pv = zn === "sinai" ? 0.03 : wetC > 0.3 ? 0.5 : zn === "levant" ? 0.35 : zn === "syria" ? 0.3 : 0.08;
  if (ch > 0.5 && r() < pv && !nearTown(cx, cz) && clearOfLine(cx, cz, 120) && riverD(cx, cz, 500) > 60) village(K, cx, cz, x0, z0, zn, r, zn === "sinai" ? 3 : 6 + Math.floor(r() * 14));
  const g = K.build(); return anchor(g, x0, 0, z0); }
// people, animals and boats: only in the squares near the train (beyond a kilometre or so they are specks), built and dropped as it goes
const LIFE = new Map(), LIFE_R = 1;
function genLife(ti, tj) { const r = seeded(ti * 31337 + tj * 7331 + 5), x0 = ti * TILE, z0 = tj * TILE, K = new Kit(), zn = zoneOf(x0 + 500, z0 + 500); const pt = () => { const x = x0 + r() * TILE, z = z0 + r() * TILE; return [x, z, terrainH(x, z)]; };
  // people at work in the fields (the barley harvest: reapers with sickles, binders), and animals
  for (let k = 0; k < 14; k++) { const [x, z, h] = pt(); if (h < 0.5 || nearTown(x, z) || !clearOfLine(x, z) || riverD(x, z, 300) < 10) continue; const wet = wetland(x, z);
    if (wet > 0.3 && r() < 0.5) { for (let q = 0; q < 2 + r() * 4; q++) person(K, x - x0 + q * 1.6, h, z - z0 + r() * 2, r() * 6.28, zn, r); continue; }
    if (r() < 0.35) { const kind = zn === "egypt" || zn === "delta" ? (r() < 0.5 ? "cattle" : "goat") : r() < 0.6 ? "sheep" : "goat", n = kind === "cattle" ? 3 + r() * 5 : 8 + r() * 18, col = kind === "cattle" ? [0x8a5a32, 0xd8ccb0, 0x3a2a20, 0xb07a40] : kind === "sheep" ? [0xd8ccb0, 0xc8b898, 0x8a6a4a, 0x3a2e24] : [0x3a2e24, 0x6a4a2a, 0xc8b8a0, 0x2a2018];
      for (let q = 0; q < n; q++) { const xx = x + (r() - 0.5) * 30, zz = z + (r() - 0.5) * 30, hh = terrainH(xx, zz); if (hh > 0.5 && clearOfLine(xx, zz)) K.add(kind, "beast", xx - x0, hh, zz - z0, 1, 1, 1, r() * 6.28, col[(r() * col.length) | 0]); } person(K, x - x0 + 18, h, z - z0, r() * 6.28, zn, r); }
    else if (r() < 0.2) { const ry = r() * 6.28; for (let q = 0; q < 3 + r() * 5; q++) { const xx = x + Math.sin(ry) * q * 2.4, zz = z + Math.cos(ry) * q * 2.4, hh = terrainH(xx, zz); if (hh > 0.5 && clearOfLine(xx, zz)) K.add(r() < 0.8 ? "packdonkey" : "donkey", "beast", xx - x0, hh, zz - z0, 1, 1, 1, ry, [0x8a7a6a, 0x6a5a4a, 0x9a8a78][(r() * 3) | 0]); } person(K, x - x0 - Math.sin(ry) * 2, h, z - z0 - Math.cos(ry) * 2, ry, zn, r); } }   // a donkey caravan: the only pack animal of the age (no camels yet)
  // boats on the rivers
  for (let k = 0; k < 30; k++) { const [x, z] = pt(), rd = riverD(x, z, 400); if (rd > -15) continue; const egy = zn === "egypt" || zn === "delta", y = riverLevel(x, z) - 0.5; K.add(egy ? "nileboat" : "reedboat", egy ? "sail" : "reed", x - x0, y, z - z0, 1, 1, 1, r() * 6.28); if (r() < 0.7) person(K, x - x0, y + 0.6, z - z0, r() * 6.28, zn, r); if (r() < 0.6) break; }
  return anchor(K.build(), x0, 0, z0); }
function streamLife(x, z) { const ci = Math.floor(x / TILE), cj = Math.floor(z / TILE); let made = 0; for (let i = ci - LIFE_R; i <= ci + LIFE_R; i++) for (let j = cj - LIFE_R; j <= cj + LIFE_R; j++) { const k = i + "," + j; if (!LIFE.has(k) && made < 1) { LIFE.set(k, genLife(i, j)); made++; } }
  for (const [k, g] of LIFE) { const [i, j] = k.split(",").map(Number); if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) > LIFE_R + 1) { unanchor(g); g.traverse(o => o.isInstancedMesh && o.dispose()); LIFE.delete(k); } } }
function streamTiles(x, z) { const ci = Math.floor(x / TILE), cj = Math.floor(z / TILE); let made = 0;
  for (let d = 0; d <= TR; d++) for (let i = ci - d; i <= ci + d; i++) for (let j = cj - d; j <= cj + d; j++) { if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== d) continue; const k = i + "," + j; if (!TILES.has(k) && made < 2) { TILES.set(k, genTile(i, j)); made++; } }
  for (const [k, g] of TILES) { const [i, j] = k.split(",").map(Number); if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) > TR + 1) { unanchor(g); g.traverse(o => o.isInstancedMesh && o.dispose()); TILES.delete(k); } } }
