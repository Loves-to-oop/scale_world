
DIAG.stage("building the field");
// ---------- the lot, in a frame along the foul lines: u runs out the third-base line (north-west), w out the first-base line (north-east) ----------
const UA = dir(-D45), WA = dir(D45), P2 = (u, w, y = 0) => V3(u * UA.x + w * WA.x, y, u * UA.z + w * WA.z), toUW = (x, z) => [x * UA.x + z * UA.z, x * WA.x + z * WA.z];
const ROT_U = Math.atan2(-UA.x, -UA.z), ROT_W = Math.atan2(-WA.x, -WA.z);
// Rogers Street behind the third-base side, the railroad behind the first-base side, Huntington Avenue beyond left field
var GATE_U = 42, LF_GATE = null, SCORE = { c: null, t: null, line: [[], []] };
const ROGERS = [-50, -38], RAIL = [-80, -42], HUNT = [128, 146], LOT = { u0: -40, w0: -38 };
const SKYC = 0xb8cce0; scene.background = new THREE.Color(SKYC); scene.fog = new THREE.Fog(SKYC, 250, 1400);
const hemi = new THREE.HemisphereLight(0xdde6f0, 0x6a5e48, 1.0); scene.add(hemi);
// October 1, about 3:30 in the afternoon in Boston: the sun in the south-west, about 30° up, behind the third-base stands
const sun = new THREE.DirectionalLight(0xfff0dc, 2.6); sun.position.set(-140, 120, 150); sun.castShadow = QL >= 2; sun.shadow.mapSize.set(IS_HEADSET ? 2048 : 4096, IS_HEADSET ? 2048 : 4096);
Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 10, far: 500 }); sun.shadow.bias = -0.0004; sun.target.position.set(0, 0, -60); scene.add(sun, sun.target);

// ---------- textures ----------
const grassT = tex(256, 256, (g, w, h) => { g.fillStyle = "#5a7a34"; g.fillRect(0, 0, w, h); const r = mulberry(3); for (let i = 0; i < 5000; i++) { const v = r(); g.fillStyle = v < 0.4 ? "#4e6e2c" : v < 0.8 ? "#68883c" : "#7a8a48"; g.fillRect(r() * w, r() * h, 1.5, 3); } }, [60, 60]);
const dirtT = tex(256, 256, (g, w, h) => { g.fillStyle = "#9a7a58"; g.fillRect(0, 0, w, h); const r = mulberry(4); for (let i = 0; i < 4000; i++) { const v = 120 + r() * 60 | 0; g.fillStyle = `rgba(${v},${v * 0.8 | 0},${v * 0.6 | 0},0.5)`; g.fillRect(r() * w, r() * h, 2, 2); } }, [30, 30]);
const streetT = tex(256, 256, (g, w, h) => { g.fillStyle = "#8a8070"; g.fillRect(0, 0, w, h); const r = mulberry(5); for (let i = 0; i < 3000; i++) { const v = 100 + r() * 70 | 0; g.fillStyle = `rgba(${v},${v * 0.95 | 0},${v * 0.85 | 0},0.6)`; g.fillRect(r() * w, r() * h, 3, 2); } for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(90,70,40,0.3)"; g.beginPath(); g.ellipse(r() * w, r() * h, 6, 3, r() * 3, 0, 7); g.fill(); } }, [40, 40]);
const boardT = tex(128, 256, (g, w, h) => { g.fillStyle = "#9a958a"; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { g.fillStyle = `rgba(0,0,0,${0.15 + (x % 32 ? 0.1 : 0)})`; g.fillRect(x, 0, 2, h); } const r = mulberry(6); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(255,240,220,${r() * 0.08})`; g.fillRect(r() * w, r() * h, 1, 20); } }, [1, 1]);
const brickT = tex(256, 256, (g, w, h) => { g.fillStyle = "#8a4a34"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) for (let x = (y / 8) % 2 * 8; x < w; x += 16) { g.fillStyle = `rgb(${130 + Math.random() * 30 | 0},${62 + Math.random() * 15 | 0},${44 + Math.random() * 10 | 0})`; g.fillRect(x, y, 15, 7); } }, [1, 1]);
function windowsT(cols, rows, base = "#8a4a34") { return tex(512, 512, (g, w, h) => { g.drawImage(brickT.image, 0, 0, w, h); g.drawImage(brickT.image, 256, 0); g.drawImage(brickT.image, 0, 256); g.drawImage(brickT.image, 256, 256); const cw = w / cols, rh = h / rows; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { g.fillStyle = "#c8b898"; g.fillRect(i * cw + cw * 0.22, j * rh + rh * 0.18, cw * 0.56, rh * 0.62); g.fillStyle = Math.random() < 0.2 ? "#5a6470" : "#2a2e34"; g.fillRect(i * cw + cw * 0.27, j * rh + rh * 0.22, cw * 0.46, rh * 0.54); } }); }
const MAT = { grass: new THREE.MeshStandardMaterial({ map: grassT, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), dirt: new THREE.MeshStandardMaterial({ map: dirtT, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), street: new THREE.MeshStandardMaterial({ map: streetT, roughness: 1 }), board: new THREE.MeshStandardMaterial({ map: boardT, roughness: 0.95 }),
  wood: M(0x7a6448), seat: M(0x5a4a38), paint: M(0x3a5a3a), roof: M(0x5a5a58, { roughness: 0.7 }), col: M(0x5a5a52), chalk: new THREE.MeshBasicMaterial({ color: 0xf4f2ea }), white: M(0xf0eee6), iron: M(0x3a3a3a, { metalness: 0.5, roughness: 0.5 }), rope: M(0xb8a888), stone: M(0x9a968a) };

// ---------- the ground: streets and yards outside, the playing field inside ----------
{ const g = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), MAT.street); g.position.y = -0.05; g.receiveShadow = true; scene.add(g);
  const sh = new THREE.Shape(); const pts = LOTPOLY;
  pts.forEach((p, i) => i ? sh.lineTo(p.x, -p.z) : sh.moveTo(p.x, -p.z)); const f = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), MAT.grass); f.receiveShadow = true; scene.add(f);
  const flat = (geo, mat, y) => { const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), mat); m.position.y = y; m.receiveShadow = true; scene.add(m); return m; };
  // the base paths, the dirt round home and the bases, and the pitcher's box (a raised mound, at most 15 in under the 1903 rules)
  // the infield was skinned, all dirt, as the 1903 panorama photographs show: from home plate out to an arc 95 ft from the pitcher's box
  { const R0 = 95 * FT, sh = new THREE.Shape(), pts = [V3(0, 0, 0)], hit = s => { let lo = 0, hi = 60; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (dir(s * D45).multiplyScalar(m).distanceTo(PM) < R0) lo = m; else hi = m; } return dir(s * D45).multiplyScalar(lo); };
    const p1 = hit(1), p3 = hit(-1), a1 = Math.atan2(p1.x - PM.x, -(p1.z - PM.z)), a3 = Math.atan2(p3.x - PM.x, -(p3.z - PM.z)); pts.push(dir(D45).multiplyScalar(1).add(V3(0, 0, 0)), p1); for (let k = 1; k < 30; k++) { const a = lerpN(a1, a3, k / 30); pts.push(V3(PM.x + Math.sin(a) * R0, 0, PM.z - Math.cos(a) * R0)); } pts.push(p3);
    pts.forEach((p, k) => k ? sh.lineTo(p.x, -p.z) : sh.moveTo(p.x, -p.z)); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), MAT.dirt); m.position.y = 0.011; m.receiveShadow = true; scene.add(m); }
  flat(new THREE.CircleGeometry(13 * FT, 32), MAT.dirt, 0.013); const mound = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.9, 0.3, 24), MAT.dirt); mound.position.set(PM.x, 0.15, PM.z); mound.receiveShadow = true; scene.add(mound);
  const rubber = box(24 * IN(1), 0.03, 6 * IN(1), MAT.white, PM.x, 0.31, PM.z);
  // the sandy patches in the outfield where the grass would not grow (they're in every account of the park)
  const r = mulberry(11); for (let i = 0; i < 9; i++) { const a = (r() - 0.5) * 1.4, d = 50 + r() * 70, p = dir(a).multiplyScalar(d), s = flat(new THREE.CircleGeometry(1, 18), MAT.dirt, 0.008); s.position.set(p.x, 0.008, p.z); s.scale.set(1.5 + r() * 2.5, 1, 1 + r() * 2); s.rotation.y = r() * 3; s.material = MAT.dirt; }
  // home plate (a 17-in pentagon since 1900), the bases (15-in canvas bags), the foul lines, the batter's and coaches' boxes
  const hp = new THREE.Shape([[0, 0], [8.5, -8.5], [8.5, -17], [-8.5, -17], [-8.5, -8.5]].map(([x, y]) => new THREE.Vector2(x * IN(1), y * IN(1)))); const hpm = new THREE.Mesh(new THREE.ShapeGeometry(hp).rotateX(-Math.PI / 2), MAT.white); hpm.rotation.y = Math.PI; hpm.position.y = 0.02; scene.add(hpm);
  for (const b of [B1, B2, B3]) box(15 * IN(1), 0.1, 15 * IN(1), MAT.white, b.x, 0.05, b.z, D45);
  for (const s of [-1, 1]) { const d = dir(s * D45), L = fenceDist(s * 45), m = flat(new THREE.PlaneGeometry(0.08, L), MAT.chalk, 0.02); m.position.copy(d.clone().multiplyScalar(L / 2)).setY(0.02); m.rotation.y = s * D45; }
  for (const s of [-1, 1]) { const cx = s * (6 + 2) * IN(1) + s * 2 * FT; for (const [x0, z0, x1, z1] of [[cx - 2 * FT, -3 * FT, cx + 2 * FT, -3 * FT], [cx - 2 * FT, 3 * FT, cx + 2 * FT, 3 * FT], [cx - 2 * FT, -3 * FT, cx - 2 * FT, 3 * FT], [cx + 2 * FT, -3 * FT, cx + 2 * FT, 3 * FT]]) box(Math.abs(x1 - x0) + 0.05, 0.005, Math.abs(z1 - z0) + 0.05, MAT.chalk, (x0 + x1) / 2, 0.02, (z0 + z1) / 2); } }
function IN(n) { return n * 0.0254; }

// ---------- the fence: 14 ft of boards round the outfield and down the sides of the lot ----------
const FENCE_H = 14 * FT, WALLS = [];
function boardWall(a, b, h = FENCE_H, gapAt = null) { const L = a.distanceTo(b); if (L < 0.05) return; const bg = new THREE.BoxGeometry(L, h, 0.12), uv = bg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L / 3); const m = new THREE.Mesh(bg, MAT.board); m.position.copy(a).add(b).multiplyScalar(0.5).setY(h / 2); m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); m.castShadow = m.receiveShadow = true; scene.add(m); WALLS.push({ a: a.clone(), b: b.clone(), h }); }
// the fence along every line of the lot, with two gates: the main entrance from Huntington Avenue in the left-field corner (the one in the
// crowd photograph, under its arched sign) and one from the Rogers Avenue side, behind the gap between the grandstand and the third-base bleachers
const GATES = []; { const gate = (edge, frac, name) => { const a = LOTPOLY[edge], b = LOTPOLY[(edge + 1) % LOTPOLY.length], c = a.clone().lerp(b, frac), t = b.clone().sub(a).normalize(), n = V3(t.z, 0, -t.x); if (inLot(c.x + n.x * 2, c.z + n.z * 2)) n.negate(); GATES.push({ name, c, t, n, half: 3, edge }); };
  gate(3, 0.07, "Huntington Avenue"); gate(6, 0.83, "Rogers Avenue");
  for (let i = 0; i < LOTPOLY.length; i++) { const a = LOTPOLY[i], b = LOTPOLY[(i + 1) % LOTPOLY.length], gs = GATES.filter(g => g.edge === i).sort((g1, g2) => a.distanceTo(g1.c) - a.distanceTo(g2.c)); let p = a;
    for (const g of gs) { boardWall(p, g.c.clone().addScaledVector(g.t, -g.half)); p = g.c.clone().addScaledVector(g.t, g.half); for (const s of [-1, 1]) { const q = g.c.clone().addScaledVector(g.t, s * g.half); box(0.45, FENCE_H + 1.2, 0.45, MAT.paint, q.x, (FENCE_H + 1.2) / 2, q.z); } } boardWall(p, b); } }
{
  // foul poles were not yet used everywhere; this park marked the line on the fence
  // the tool shed in deep centre field (in play) and the flagpole
  const tsP = dir(0.05).multiplyScalar(fenceDist(3) - 4); box(6, 3.2, 4, MAT.board, tsP.x, 1.6, tsP.z, 0.05); box(6.6, 0.2, 4.6, MAT.roof, tsP.x, 3.3, tsP.z, 0.05);
  const fp = dir(-0.12).multiplyScalar(fenceDist(-7) - 3); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.14, 24, 8), MAT.white); pole.position.set(fp.x, 12, fp.z); scene.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.8, 8, 1), new THREE.MeshStandardMaterial({ map: tex(170, 90, (g) => { for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#f0f0f0" : "#b22234"; g.fillRect(0, i * 90 / 13, 170, 90 / 13 + 1); } g.fillStyle = "#3c3b6e"; g.fillRect(0, 0, 70, 48); g.fillStyle = "#fff"; for (let j = 0; j < 9; j++) for (let i = 0; i < (j % 2 ? 5 : 6); i++) g.fillRect(5 + i * 11 + (j % 2 ? 5 : 0), 3 + j * 5, 2, 2); }), side: THREE.DoubleSide }));
  flag.position.set(fp.x + 1.75, 22.8, fp.z); scene.add(flag); window.FLAG = flag;
  // painted advertisements on the fence, as the 1903 photographs show them. Inside, on the right-field fence (facing the stands): the ones legible
  // in the September 22, 1903 panorama; the others there can't be read, so they are left as faded, unreadable lettering. Outside, along
  // Huntington Avenue: "EMERSON SHOE" and the arched sign over the left-field entrance, from the World Series photo taken from the warehouse.
  // inside, on the right-field fence, in the order the September 1903 panorama shows them from the foul line toward centre
  const ad = (deg0, deg1, spec, inside = true, y0 = 0.25, hh = 3.85) => { const a = dir(deg0 * Math.PI / 180).multiplyScalar(fenceDist(deg0)), b = dir(deg1 * Math.PI / 180).multiplyScalar(fenceDist(deg1)), L = a.distanceTo(b), m = paintedPlane(L * 0.98, hh, spec);
    const c = a.clone().add(b).multiplyScalar(0.5), n = c.clone().normalize(); m.position.copy(c).addScaledVector(n, inside ? -0.08 : 0.08).setY(y0 + hh / 2); m.lookAt(inside ? V3(0, y0 + hh / 2, 0) : c.clone().addScaledVector(n, 10).setY(y0 + hh / 2)); scene.add(m); return L; };
  const faded = (seed, bg) => ({ bg, margin: 0.05, wear: 0.9, seed, lines: [{ text: "▬▬▬ ▬▬ ▬▬▬▬", font: F_GOTHIC, size: 0.7, y: 1.6, color: "rgba(40,30,25,0.35)" }, { text: "▬▬▬▬▬ ▬▬▬", font: F_GOTHIC, size: 0.5, y: 2.6, color: "rgba(40,30,25,0.3)" }] });
  ad(40, 44.5, { bg: "#ece4cc", border: "#7a1a14", lines: [{ text: "Red Fox Ale", font: F_SCRIPT, size: 1.7, y: 2.45, color: "#8a1a14", shadow: "rgba(40,10,5,0.5)" }] });
  ad(36, 40, { bg: "#e8e2d0", margin: 0.05, wear: 0.8, lines: [{ text: "THIS IS THE", font: F_GOTHIC, size: 0.55, y: 0.95, color: "#2a2420" }, { text: "▬▬▬▬▬▬▬", font: F_GOTHIC, size: 0.9, y: 2.1, color: "rgba(40,30,25,0.45)" }, { text: "WINNERS", font: F_GOTHIC, size: 0.55, y: 3.1, color: "#2a2420" }] });
  ad(32, 36, faded(3, "#e4ddc8")); ad(28, 32, { bg: "#ece6d4", border: "#1a1a1a", lines: [{ text: "CCA", font: F_GOTHIC, size: 2.2, y: 2.5, color: "#141414", track: 0.15 }, { text: "▬▬▬▬ ▬▬▬▬▬ ▬▬▬", font: F_GOTHIC, size: 0.35, y: 3.25, color: "rgba(20,20,20,0.4)" }] });
  ad(23, 28, { bg: "#ece6d4", border: "#141414", lines: [{ text: "IVER JOHNSON", font: F_GOTHIC, size: 1.3, y: 1.8, color: "#141414", track: 0.05 }, { text: "SPORTING GOODS CO.", font: F_SLAB, size: 0.62, y: 2.9, color: "#141414" }] });
  ad(15, 22, faded(7, "#e8e0cc"));
  // outside, along Huntington Avenue: "EMERSON SHOE" painted straight onto the fence boards in huge outlined letters ("HAND..." below it), and
  // "HOOT MON" and "CMC", all legible in the photographs; the rest of the boards carry ads too faded or far to read
  ad(-35.5, -31.5, { bg: "#e8e0cc", border: "#1a2a4a", lines: [{ text: "HOOT MON", font: F_SLAB, size: 0.55, y: 0.95, color: "#1a2a4a" }, { text: "CMC", font: F_GOTHIC, size: 1.9, y: 3.0, color: "#1a2a4a", track: 0.2 }] }, false);
  ad(-31, -26, faded(11, "#e4dccc"), false); ad(-25.5, -21, faded(13, "#ece4d0"), false);
  LF_GATE = GATES[0].c.clone();
  // the scoreboard, mounted above the right-field fence toward right-centre, with the innings in a row
  const sbA = 20, sbP = dir(sbA * Math.PI / 180).multiplyScalar(fenceDist(sbA) - 0.3); SCORE.c = document.createElement("canvas"); SCORE.c.width = 1024; SCORE.c.height = 256; SCORE.t = new THREE.CanvasTexture(SCORE.c); SCORE.t.colorSpace = THREE.SRGBColorSpace;
  const sb = new THREE.Mesh(new THREE.PlaneGeometry(12, 3), new THREE.MeshStandardMaterial({ map: SCORE.t, roughness: 0.9 })); sb.position.set(sbP.x, FENCE_H + 2, sbP.z); sb.lookAt(0, FENCE_H + 2, 0); scene.add(sb); box(12.4, 3.4, 0.2, MAT.wood, sbP.x, FENCE_H + 2, sbP.z, sb.rotation.y).position.addScaledVector(V3(sbP.x, 0, sbP.z).normalize(), 0.12);
  for (const s of [-5, 5]) { const p = sbP.clone().add(V3(-sbP.z, 0, sbP.x).normalize().multiplyScalar(s)); box(0.25, FENCE_H + 3.5, 0.25, MAT.wood, p.x, (FENCE_H + 3.5) / 2, p.z); } }
