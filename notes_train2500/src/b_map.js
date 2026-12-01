// ---------- the map: latitude and longitude to metres (x east, z south), centred about 32.5 N, 38.5 E ----------
const LAT0 = 32.5, LON0 = 38.5, KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KZ = 110574;
const LL = (lat, lon) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
function poly(pts) { const P = pts.map(([a, b]) => LL(a, b)); let x0 = 1e12, x1 = -1e12, z0 = 1e12, z1 = -1e12; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return { P, box: [x0, x1, z0, z1], inside(x, z) { if (x < x0 || x > x1 || z < z0 || z > z1) return false; let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; },
    edge(x, z) { let b = 1e12; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[j], [bx, bz] = P[i], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 ? clampN(((x - ax) * dx + (z - az) * dz) / l2, 0, 1) : 0; b = Math.min(b, Math.hypot(x - ax - t * dx, z - az - t * dz)); } return b; } }; }
function line(pts) { const P = pts.map(([a, b]) => LL(a, b)); let x0 = 1e12, x1 = -1e12, z0 = 1e12, z1 = -1e12; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return { P, box: [x0, x1, z0, z1], d(x, z, m = 1e12) { if (x < x0 - m || x > x1 + m || z < z0 - m || z > z1 + m) return 1e12; let b = 1e12; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 ? clampN(((x - ax) * dx + (z - az) * dz) / l2, 0, 1) : 0; b = Math.min(b, Math.hypot(x - ax - t * dx, z - az - t * dz)); } return b; } }; }
// ---------- sea: the eastern Mediterranean, and the head of the Gulf (then some way north of today's coast: the marshes reached toward Ur) ----------
const MED = poly([[37.0, 27.0], [36.8, 30.5], [36.6, 32.5], [36.8, 34.6], [36.6, 35.6], [36.2, 35.85], [35.6, 35.75], [35.15, 35.9], [34.75, 35.95], [34.43, 35.8], [34.12, 35.63], [33.9, 35.48], [33.56, 35.36],
  [33.27, 35.2], [32.83, 34.98], [32.5, 34.88], [32.08, 34.75], [31.6, 34.5], [31.32, 34.25], [31.18, 33.9], [31.1, 33.4], [31.15, 32.9], [31.08, 32.4], [31.25, 32.0], [31.45, 31.6], [31.55, 31.1], [31.5, 30.6],
  [31.4, 30.2], [31.25, 29.9], [31.0, 29.5], [30.9, 28.5], [31.2, 27.0]]);
const GULF = poly([[30.95, 46.6], [30.6, 46.9], [30.2, 47.6], [29.9, 48.3], [29.4, 48.6], [28.5, 49.5], [28.5, 51.0], [29.5, 50.5], [30.2, 49.4], [30.7, 48.3], [31.0, 47.4]]);
function seaDist(x, z) { const inM = MED.inside(x, z), inG = GULF.inside(x, z); let d = Math.min(MED.edge(x, z), GULF.edge(x, z)); return inM || inG ? d : -d; }
// ---------- relief: the Lebanon and Anti-Lebanon, the hills of Palestine, the Syrian plateau, the Zagros far to the east; the Nile and its desert edges ----------
const LEBANON = line([[34.65, 36.2], [34.2, 35.95], [33.85, 35.75], [33.5, 35.6], [33.25, 35.5]]), ANTILEB = line([[34.35, 36.6], [33.9, 36.3], [33.4, 35.85]]);
const PALEST = line([[33.0, 35.4], [32.6, 35.3], [32.2, 35.25], [31.8, 35.15], [31.4, 35.05]]), CARMEL = line([[32.75, 34.98], [32.55, 35.2]]);
const BISHRI = line([[35.6, 39.0], [35.25, 39.6]]), ZAGROS = line([[35.5, 45.5], [34.0, 46.5], [33.0, 47.0], [32.0, 48.0]]);
const RIVERS = [
  ["the Euphrates", line([[31.0, 46.15], [31.33, 45.65], [31.8, 45.15], [32.3, 44.65], [32.55, 44.55], [33.05, 44.2], [33.4, 43.6], [33.64, 42.83], [34.1, 42.35], [34.4, 41.95], [34.47, 41.3], [34.55, 40.9], [35.0, 40.4], [35.45, 39.95], [35.95, 39.05], [36.05, 38.3], [36.3, 38.2], [37.0, 38.0]]), 260],
  ["the Tigris", line([[31.0, 47.4], [32.2, 46.0], [33.3, 44.4], [34.2, 43.9], [35.5, 43.25], [36.35, 43.15]]), 220],
  ["the Shatt en-Nil canal", line([[32.6, 44.6], [32.13, 45.23], [31.78, 45.51], [31.4, 45.75]]), 40], ["the Balikh", line([[35.95, 39.05], [36.5, 39.0], [36.9, 39.1]]), 30],
  ["the Orontes", line([[36.2, 35.9], [36.1, 36.15], [35.8, 36.45], [35.15, 36.6], [34.8, 36.7], [34.5, 36.55], [34.25, 36.4]]), 50], ["the Jordan", line([[33.2, 35.6], [32.7, 35.57], [32.2, 35.55], [31.8, 35.55]]), 30],
  ["the Nile", line([[29.4, 31.25], [29.85, 31.25], [30.05, 31.23], [30.15, 31.15]]), 750], ["the Canopic branch", line([[30.15, 31.15], [30.6, 30.85], [31.0, 30.5], [31.3, 30.3]]), 300],
  ["the Pelusiac branch", line([[30.15, 31.15], [30.5, 31.5], [30.8, 31.95], [31.05, 32.5]]), 280], ["the Sebennytic branch", line([[30.15, 31.15], [30.6, 31.1], [31.0, 31.15], [31.45, 31.2]]), 250]];
const NILE = RIVERS[6][1], DELTA = poly([[30.15, 31.2], [30.55, 30.55], [31.1, 30.0], [31.45, 30.5], [31.55, 31.1], [31.25, 32.0], [31.05, 32.55], [30.6, 31.95], [30.25, 31.5]]);
function mountainH(x, z) { let h = 0; const m = (L, r, top, w, s) => { const d = L.d(x, z, r); if (d < r) h = Math.max(h, (1 - sstepN(d, w, r)) * (top + top * 0.5 * (fbm(x / s, z / s, 4) - 0.5))); };
  m(LEBANON, 3e4, 2300, 4e3, 6000); m(ANTILEB, 2.8e4, 1900, 5e3, 6000); m(PALEST, 3e4, 650, 8e3, 5000); m(CARMEL, 1e4, 450, 2e3, 3000); m(BISHRI, 3e4, 650, 6e3, 7000); m(ZAGROS, 9e4, 2200, 2e4, 9000); return h; }
// the land's climate along the way: alluvial Sumer and Akkad, the Euphrates valley through the steppe, northern Syria, the Levant, the Sinai, the Delta, the Nile valley and its desert
function zoneOf(x, z) { const lat = LAT0 - z / KZ, lon = LON0 + x / KX;
  if (lon > 43.4) return "sumer"; if (lon > 39.4) return "euphrates"; if (lat > 34.9 && lon > 36.2) return "syria"; if (lon > 34.4 && lat > 31.3) return "levant"; if (lon > 32.6) return "sinai"; return DELTA.inside(x, z) ? "delta" : "egypt"; }
