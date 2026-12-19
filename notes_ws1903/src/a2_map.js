
// ---------- the 1902 Bromley atlas of Boston, plate 31 (80 ft to the inch), as the ground plan of everything ----------
// The ballpark, its lot, the streets and every building near it are traced from the atlas (Boston Public Library, Leventhal Map Center).
// Home plate is placed where the map's horseshoe grandstand puts it; then the lot gives the park's recorded dimensions: 350 ft to the
// Huntington Avenue fence in left, 529 ft to the far corner in centre, 281 ft to the New Gravelly Point Road fence in right, a 59 ft backstop.
// "crop" coordinates are pixels of a 1600-px-wide detail of the plate around the park (0.506 ft each); "plate" coordinates are pixels of the
// whole plate at 1601 px wide.
const MAPS = 0.506 * FT, MAP_H = [432, 872], MAP_C = [Math.cos(-20 * Math.PI / 180), Math.sin(-20 * Math.PI / 180)], MAP_P = [-MAP_C[1], MAP_C[0]];
const fromCrop = (cx, cy) => { const vx = cx - MAP_H[0], vy = cy - MAP_H[1]; return V3((vx * MAP_P[0] + vy * MAP_P[1]) * MAPS, 0, -(vx * MAP_C[0] + vy * MAP_C[1]) * MAPS); };
const fromPlate = (px, py) => fromCrop(2.997 * px - 770.4, 2.997 * py - 1303.7);
// the ballpark's lot: the irregular line against the neighbouring lots on the north-west, Huntington Avenue, the east lot line, New Gravelly Point Road, the west lot line
const LOTPOLY = [[110, 672], [440, 330], [550, 255], [660, 215], [1440, 520], [1062, 1040], [232, 1450]].map(([x, y]) => fromCrop(x, y));
function inPolyEarly(x, z) { return inPoly(LOTPOLY, x, z); }
function inPoly(P, x, z) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) c = !c; } return c; }
const inLot = (x, z) => inPoly(LOTPOLY, x, z);
function rayPoly(P, o, d) { let best = Infinity; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], ex = b.x - a.x, ez = b.z - a.z, den = d.x * ez - d.z * ex; if (Math.abs(den) < 1e-9) continue; const t = ((a.x - o.x) * ez - (a.z - o.z) * ex) / den, u = ((a.x - o.x) * d.z - (a.z - o.z) * d.x) / den; if (t > 0 && u >= 0 && u <= 1) best = Math.min(best, t); } return best; }
// streets: Huntington Avenue (100 ft wide, a grass reservation down the middle carrying the trolley tracks), Rogers Avenue over the Stony Brook culvert,
// New Gravelly Point Road between the park and the Boston & Providence Railroad yards
const HUNT_S = [fromCrop(-400, -230), fromCrop(2200, 773)], HUNT_DIR = HUNT_S[1].clone().sub(HUNT_S[0]).normalize(), HUNT_N = V3(HUNT_DIR.z, 0, -HUNT_DIR.x);
// HUNT_N points away from the ballpark, across the avenue
{ const m = HUNT_S[0].clone().lerp(HUNT_S[1], 0.4); if (inPolyEarly(m.x + HUNT_N.x * -8, m.z + HUNT_N.z * -8) === false && inPolyEarly(m.x + HUNT_N.x * 8, m.z + HUNT_N.z * 8)) HUNT_N.negate(); }
const ROGERS_L = [fromCrop(-120, 760), fromCrop(330, -180)], ROAD_L = [fromCrop(-200, 1660), fromCrop(1062, 1040), fromCrop(1700, 160)];
{ const tab = new Map(); fenceDist = deg => { const k = Math.round(deg * 4); if (!tab.has(k)) tab.set(k, rayPoly(LOTPOLY, V3(0, 0, 0), dir(k / 4 * Math.PI / 180))); return tab.get(k); }; }
