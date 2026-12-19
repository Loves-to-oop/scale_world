
// ---------- painted signs, the way sign painters did them in 1903: lettering painted straight onto boards or a painted panel, with the plank
// seams showing through, weathered and chipped; letters outlined or shadowed for legibility at a distance ----------
const PX_M = 48;
function paintedCanvas(wM, hM, spec) { const W = Math.min(2048, Math.round(wM * PX_M)), H = Math.min(1024, Math.round(hM * PX_M)), s = W / wM, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"), r = mulberry(Math.round(wM * 131 + hM * 17 + (spec.seed || 0)));
  // the boards: vertical planks about 15 cm wide, each a slightly different tone, with grain
  const plank = spec.plank || "#8f8a7e"; g.fillStyle = plank; g.fillRect(0, 0, W, H); const pw = 0.15 * s;
  for (let x = 0; x < W; x += pw) { g.fillStyle = `rgba(${r() < 0.5 ? "255,250,240" : "40,30,20"},${0.04 + r() * 0.08})`; g.fillRect(x, 0, pw, H); for (let k = 0; k < 6; k++) { g.fillStyle = `rgba(40,30,20,${0.05 + r() * 0.06})`; g.fillRect(x + r() * pw, 0, 1, H); } }
  // the paint: an optional panel of ground colour, then the lettering
  const panel = spec.bg; if (panel) { g.fillStyle = panel; const m = (spec.margin ?? 0.08) * s; g.fillRect(m, m, W - 2 * m, H - 2 * m); if (spec.border) { g.strokeStyle = spec.border; g.lineWidth = Math.max(2, 0.03 * s); g.strokeRect(m + 0.07 * s, m + 0.07 * s, W - 2 * m - 0.14 * s, H - 2 * m - 0.14 * s); g.lineWidth = Math.max(1, 0.012 * s); g.strokeRect(m + 0.13 * s, m + 0.13 * s, W - 2 * m - 0.26 * s, H - 2 * m - 0.26 * s); } }
  g.textAlign = "center"; g.textBaseline = "alphabetic";
  for (const L of spec.lines || []) { const px = L.size * s, font = `${L.weight || ""} ${px}px ${L.font}`; g.font = font; let w = g.measureText(L.text).width, sx = 1; const maxW = (L.maxW || wM * 0.9) * s; if (w > maxW) sx = maxW / w; const x = (L.x ?? wM / 2) * s, y = L.y * s;
    const draw = (dx, dy, style, mode) => { g.save(); g.translate(x + dx, y + dy); g.scale(sx, 1); if (L.track) { let cx = -((L.text.length - 1) * L.track * s + [...L.text].reduce((a, ch) => a + g.measureText(ch).width, 0)) / 2; for (const ch of L.text) { const cw = g.measureText(ch).width; if (mode === "s") g.strokeText(ch, cx + cw / 2, 0); else g.fillText(ch, cx + cw / 2, 0); cx += cw + L.track * s; } } else { if (mode === "s") g.strokeText(L.text, 0, 0); else g.fillText(L.text, 0, 0); } g.restore(); };
    if (L.shadow) { g.fillStyle = L.shadow; draw(px * 0.05, px * 0.05, null, "f"); }
    if (L.outline) { g.strokeStyle = L.outline; g.lineWidth = px * (L.outlineW || 0.09); g.lineJoin = "round"; draw(0, 0, null, "s"); }
    g.fillStyle = L.color; draw(0, 0, null, "f"); }
  // wear: the boards' seams cut through the paint, and paint has flaked off here and there
  g.globalCompositeOperation = "multiply"; for (let x = pw; x < W; x += pw) { g.fillStyle = "rgba(60,50,40,0.55)"; g.fillRect(x - 1, 0, 2, H); } g.globalCompositeOperation = "source-over";
  const wear = spec.wear ?? 0.5; for (let k = 0; k < 600 * wear; k++) { g.fillStyle = `rgba(${plank === "#8f8a7e" ? "150,145,132" : "120,110,96"},${0.3 + r() * 0.5})`; const x = r() * W, y = r() * H; g.beginPath(); g.ellipse(x, y, 1 + r() * 4, 0.5 + r() * 2, r() * 3, 0, 7); g.fill(); }
  g.fillStyle = `rgba(90,80,60,${0.06 * wear})`; g.fillRect(0, H * 0.8, W, H * 0.2); return c; }
function paintedTex(wM, hM, spec) { const t = new THREE.CanvasTexture(paintedCanvas(wM, hM, spec)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function paintedPlane(wM, hM, spec, side = THREE.FrontSide) { return new THREE.Mesh(new THREE.PlaneGeometry(wM, hM), new THREE.MeshStandardMaterial({ map: paintedTex(wM, hM, spec), roughness: 0.92, side, emissive: 0x1c1a16 })); }

// ---------- a building facade drawn to measure: brick laid course by course, stone string courses, windows bay by bay with lintels and sills ----------
function facadeCanvas(wM, hM, o) { const s = Math.min(24, 2048 / wM, 2048 / hM), W = Math.round(wM * s), H = Math.round(hM * s), c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"), r = mulberry(Math.round(wM * 7 + hM * 13 + (o.seed || 0))), bc = new THREE.Color(o.brick || "#8a4a34");
  g.fillStyle = o.mortar || "#8a8274"; g.fillRect(0, 0, W, H); const bh = 0.075 * s, bw = 0.21 * s;
  for (let y = 0, row = 0; y < H; y += bh, row++) for (let x = (row % 2) * bw / 2 - bw; x < W; x += bw) { const cc = bc.clone().offsetHSL((r() - 0.5) * 0.015, (r() - 0.5) * 0.05, (r() - 0.5) * 0.09); g.fillStyle = "#" + cc.getHexString(); g.fillRect(x + 1, y + 1, bw - 1.5, bh - 1.5); }
  const stone = o.stone || "#c8bea8", floors = o.floors, base = o.base || 0, fh = (hM - base - (o.attic || 0.8)) / floors;
  if (base) { g.fillStyle = o.baseColor || stone; g.fillRect(0, H - base * s, W, base * s); for (let x = 0; x < W; x += 0.9 * s) { g.fillStyle = "rgba(0,0,0,0.12)"; g.fillRect(x, H - base * s, 1.5, base * s); } }
  for (const b of o.bands || []) { g.fillStyle = stone; g.fillRect(0, H - b * s - 0.12 * s, W, 0.25 * s); g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(0, H - b * s + 0.13 * s, W, 0.05 * s); }
  const bays = o.bays || Math.max(1, Math.round(wM / (o.bayW || 3.2))), bwM = wM / bays;
  for (let f = 0; f < floors; f++) { const y0 = hM - base - (f + 1) * fh; for (let k = 0; k < bays; k++) { if (o.skip && o.skip(k, f)) continue; const pair = o.pairs ? 2 : 1, ww = (o.winW || 1.0) * s, wh = fh * (o.winH || 0.58) * s, cx = (k + 0.5) * bwM * s;
      for (let p = 0; p < pair; p++) { const x = cx + (pair === 2 ? (p ? 0.38 : -0.38) * s * (o.winW || 1.0) * 1.6 : 0) - ww / 2, y = (y0 + fh * 0.22) * s;
        if (o.arch && (f === floors - 1 || o.archAll)) { g.fillStyle = stone; g.beginPath(); g.arc(x + ww / 2, y + ww * 0.1, ww / 2 + 0.12 * s, Math.PI, 0); g.fill(); }
        else { g.fillStyle = stone; g.fillRect(x - 0.1 * s, y - 0.22 * s, ww + 0.2 * s, 0.2 * s); }
        g.fillStyle = stone; g.fillRect(x - 0.08 * s, y + wh, ww + 0.16 * s, 0.12 * s); g.fillStyle = o.frame || "#ddd4c0"; g.fillRect(x, y, ww, wh); const gl = g.createLinearGradient(0, y, 0, y + wh); gl.addColorStop(0, "#56626e"); gl.addColorStop(0.45, "#232830"); gl.addColorStop(1, "#191c22"); g.fillStyle = gl; const fr = 0.05 * s;
        if (o.arch && (f === floors - 1 || o.archAll)) { g.beginPath(); g.arc(x + ww / 2, y + ww * 0.1, ww / 2 - fr, Math.PI, 0); g.fill(); }
        g.fillRect(x + fr, y + fr + (o.arch && (f === floors - 1 || o.archAll) ? ww * 0.1 : 0), ww - 2 * fr, wh / 2 - fr * 1.5); g.fillRect(x + fr, y + wh / 2 + fr / 2, ww - 2 * fr, wh / 2 - fr * 1.5); g.fillStyle = o.frame || "#ddd4c0"; g.fillRect(x + ww / 2 - fr / 2, y, fr, wh); } } }
  if (o.door) { const dw = o.door[1] * s, dh = o.door[2] * s, dx = o.door[0] * s - dw / 2; g.fillStyle = stone; g.fillRect(dx - 0.3 * s, H - dh - 0.4 * s, dw + 0.6 * s, dh + 0.4 * s); g.fillStyle = "#2a2018"; g.fillRect(dx, H - dh, dw, dh); }
  for (const t of o.lettering || []) { g.fillStyle = t.color || "#e8e2d0"; g.font = `${t.size * s}px ${t.font || F_GOTHIC}`; g.textAlign = "center"; let w = g.measureText(t.text).width; g.save(); g.translate(W / 2, (hM - t.y) * s); if (w > W * 0.92) g.scale(W * 0.92 / w, 1); g.globalAlpha = 0.85; g.fillText(t.text, 0, 0); g.restore(); }
  g.fillStyle = "rgba(0,0,0,0.12)"; g.fillRect(0, 0, W, 0.4 * s); return c; }
function facadeWall(a, b, h, o, y0 = 0) { const L = a.distanceTo(b), c = facadeCanvas(L, h, o), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(L, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
  m.position.copy(a).add(b).multiplyScalar(0.5).setY(y0 + h / 2); m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); scene.add(m); m.receiveShadow = true; return m; }
// a building made of facades on every side, a flat roof and a projecting cornice: the outward face of each wall faces away from the centre
function facadeBuilding(P, h, o, faceOpts = []) { const cen = P.reduce((s, p) => s.add(p), V3(0, 0, 0)).multiplyScalar(1 / P.length);
  for (let i = 0; i < P.length; i++) { let a = P[i], b = P[(i + 1) % P.length]; const mid = a.clone().add(b).multiplyScalar(0.5), n = V3(-(b.z - a.z), 0, b.x - a.x); if (n.dot(mid.clone().sub(cen)) < 0) [a, b] = [b, a]; const w = facadeWall(a, b, h, { ...o, ...(faceOpts[i] || {}), seed: i });
    const out = V3(-(b.z - a.z), 0, b.x - a.x).normalize(); w.position.addScaledVector(out, 0.02); const L = a.distanceTo(b); const cr = box(L + 0.8, 0.6, 0.7, CORNICE_M(), mid.x + out.x * 0.3, h + 0.1, mid.z + out.z * 0.3); cr.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); }
  const sh = new THREE.Shape(P.map(p => new THREE.Vector2(p.x, -p.z))), roof = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), M(0x2e2c2a)); roof.position.y = h; scene.add(roof);
  const core = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: h - 0.05, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, 0, 0), M(0x3a2a22)); core.scale.set(0.995, 1, 0.995); core.position.set(cen.x * 0.005, 0, cen.z * 0.005); scene.add(core); }
let _cornM = null; const CORNICE_M = () => _cornM || (_cornM = M(0x5a4e44));
