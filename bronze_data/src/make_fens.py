# make_fens.py -- the Flag Fen basin and its surroundings c. 900 BC for fens.html: a 20 x 20 km square (OSGB E 510-530 km, N 290-310 km)
# on a 50 m grid, from
#   OS Terrain 50 (bare-earth heights, metres above Ordnance Datum; Contains OS data (c) Crown copyright and database right 2026, OGL v3)
# and these 900 BC edits (data_assets_report.md s.2.2; lifeways dossier):
#   the drained peat fen has shrunk about 4 m since the 1850s (Holme Fen posts); in 900 BC the Flag Fen basin was freshwater reed fen with
#   open water: ground below 2.6 m OD today (the fen; connected to the basin) is raised to a peat surface at about +1.0 m OD (ESTIMATE),
#   water table +0.9 m; the deepest parts are left as meres (ESTIMATE: where and how big is not known)
#   the river: the Nene's course through the basin in 900 BC is not known in detail; Must Farm stood over one of its channels c. 850 BC.
#   The river here follows the lowest ground from the Nene valley at Peterborough to the Must Farm channel and on east (APPROXIMATE)
#   Flag Fen post alignment: c. 1 km of five rows of posts from Fengate to Northey, with a platform part-way (Wikipedia, Pryor); its line here
#   runs through the site (52.574 N, 0.190 W) to the nearest dry ground on each side (APPROXIMATE)
# Writes ../fens_data.js: FENS = { n, dx, x0, z0, h: base64 Int16 (cm), c: base64 Uint8 class, river: [[x,z,w]...], causeway: [[x,z],[x,z]],
#   platform: [x,z], mustfarm: [x,z], places: {...} } in local metres: x east, z south, origin at the Flag Fen platform.
import numpy as np, json, base64, os, heapq, math
from pyproj import Transformer
HERE = os.path.dirname(os.path.abspath(__file__)); RAW = "/tmp/research/bronze/fens/raw/"
E0, N0, DX, N = 510000, 290000, 50.0, 400
H = np.zeros((N, N))   # row 0 = north (N 310 km)
for name, (ex, ny) in {"TL19": (510000, 290000), "TL29": (520000, 290000), "TF10": (510000, 300000), "TF20": (520000, 300000)}.items():
    a = np.loadtxt(RAW + name + ".asc", skiprows=5)
    r0 = int((310000 - (ny + 10000)) / DX); c0 = int((ex - E0) / DX); H[r0:r0 + 200, c0:c0 + 200] = a
T = Transformer.from_crs(4326, 27700, always_xy=True)
def ij(lat, lon): e, n = T.transform(lon, lat); return (310000 - n) / DX, (e - E0) / DX   # fractional row, col
PL = {"Flag Fen platform": (52.574, -0.190), "Must Farm": (52.55524, -0.17732), "Whittlesey": (52.558, -0.130), "Eye": (52.6089, -0.1890),
      "Thorney": (52.6205, -0.1069), "Fengate": (52.5726, -0.2184), "Peterborough": (52.5725, -0.2395)}
pr, pc = ij(*PL["Flag Fen platform"])
def loc(r, c): return round((c - pc) * DX, 1), round((r - pr) * DX, 1)   # local x east, z south
# smooth modern artefacts (road embankments, pits) a little
from scipy import ndimage
Hs = ndimage.median_filter(H, 3)
# modern pits (the deep brick-clay pits round Whittlesey and King's Dyke, gravel pits) did not exist: fill them to the surrounding surface
cl = ndimage.grey_closing(Hs, size=(25, 25)); pit = (cl - Hs) > 4.0; pit = ndimage.binary_dilation(pit, iterations=2)
Hs = np.where(pit, ndimage.gaussian_filter(cl, 2), Hs); print("pit cells filled", int(pit.sum()))
# the fen: low ground connected to the basin round Flag Fen
low = Hs < 2.6; lab, nl = ndimage.label(low); sz = ndimage.sum(low, lab, range(1, nl + 1)); fen = np.isin(lab, 1 + np.nonzero(sz > 1500)[0])
fen = ndimage.binary_closing(fen, iterations=2) & (Hs < 3.2)
rng = np.random.default_rng(900)
def fbm(scale, octaves=4):
    out = np.zeros((N, N)); amp = 1.0
    for o in range(octaves):
        n = ndimage.gaussian_filter(rng.normal(0, 1, (N, N)), scale / 2 ** o); out += amp * n / (n.std() + 1e-9); amp *= 0.5
    return out / 1.9
peat = 1.0 + 0.18 * fbm(8)
dist_in = ndimage.distance_transform_edt(fen) * DX          # metres inside the fen edge
H9 = Hs.copy(); blend = np.clip(dist_in / 250.0, 0, 1)          # the peat laps up against the fen edge over ~250 m
H9[fen] = (Hs * (1 - blend) + peat * blend)[fen]; H9[fen] = np.maximum(H9[fen], np.minimum(Hs[fen], peat[fen]) if False else H9[fen])
H9 = np.where(fen, np.maximum(H9, 0.75), H9)
# meres: the lowest parts of today's fen, well inside the edge (ESTIMATE)
mere = fen & (Hs < np.percentile(Hs[fen], 12)) & (dist_in > 400) & (fbm(6) > 0.2)
mere = ndimage.binary_opening(mere, iterations=1)
# the river: cheapest path through low ground from the Nene at the west edge to Must Farm and on to the east edge
def path(a, b, cost):
    D = np.full((N, N), np.inf); D[a] = 0; prev = {}; q = [(0, a)]
    while q:
        d, (r, c) = heapq.heappop(q)
        if (r, c) == b: break
        if d > D[r, c]: continue
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            rr, cc = r + dr, c + dc
            if 0 <= rr < N and 0 <= cc < N:
                nd = d + cost[rr, cc] * math.hypot(dr, dc)
                if nd < D[rr, cc]: D[rr, cc] = nd; prev[(rr, cc)] = (r, c); heapq.heappush(q, (nd, (rr, cc)))
    p = [b]
    while p[-1] != a: p.append(prev[p[-1]])
    return p[::-1]
cost = np.exp(np.clip(Hs, -2, 30) / 2.0) + 0.5
west = (int(np.argmin(np.where(np.abs(np.arange(N) - 165) < 25, Hs[:, 2], 1e9))), 2)     # the Nene valley on the west edge
mr, mc = ij(*PL["Must Farm"]); mf = (int(round(mr)), int(round(mc)))
east = (int(np.argmin(np.where(np.abs(np.arange(N) - mf[0]) < 60, Hs[:, N - 3] + 0.02 * np.abs(np.arange(N) - mf[0]), 1e9))), N - 3)
P1 = path(west, mf, cost) + path(mf, east, cost)[1:]
pts = np.array(P1, float)
# smooth, then let it meander a little where it crosses the fen (the real meanders are not known)
pts = ndimage.gaussian_filter1d(pts, 6, axis=0, mode="nearest")
step = 4; pts = pts[::step]
tang = np.gradient(pts, axis=0); nrm = np.stack([-tang[:, 1], tang[:, 0]], 1); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-9
s = np.arange(len(pts)); onfen = fen[pts[:, 0].astype(int).clip(0, N - 1), pts[:, 1].astype(int).clip(0, N - 1)]
wig = (np.sin(s * 0.55) * 2.2 + np.sin(s * 0.23 + 1) * 1.6) * onfen
pts = pts + nrm * wig[:, None]
river = [[*loc(r, c), 14.0 if not f else 18.0] for (r, c), f in zip(pts, onfen)]
# carve the channel: bed 1.5 m below the water on the fen, in the valley ~1 m below the banks
rr_, cc_ = np.mgrid[0:N, 0:N]
riv = np.zeros((N, N), bool); dmin = np.full((N, N), 1e9)
for (r, c) in pts:
    d = np.hypot(rr_ - r, cc_ - c) * DX; dmin = np.minimum(dmin, d)
riv = dmin < 12
H9 = np.where(dmin < 30, np.minimum(H9, np.where(fen, 0.9, Hs) - 1.4 * np.clip(1 - dmin / 30, 0, 1)), H9)
# Flag Fen post alignment: through the platform, to dry ground on both sides along the shortest line
best = None
for bearing in range(60, 150, 2):
    a = math.radians(bearing); dr, dc = -math.cos(a), math.sin(a)   # bearing from north, clockwise; rows grow southward
    ends = []
    for sgn in (1, -1):
        k = 0
        while k < 60:
            k += 0.5; r, c = pr + sgn * dr * k, pc + sgn * dc * k
            if not fen[int(r), int(c)]: break
        ends.append((r, c, k))
    L = (ends[0][2] + ends[1][2]) * DX
    if 700 < L and (best is None or L < best[0]): best = (L, bearing, ends)
L, bearing, ends = best
causeway = [list(loc(ends[1][0], ends[1][1])), list(loc(ends[0][0], ends[0][1]))]
# classes: 0 dry ground, 1 reed fen, 2 open water (meres), 3 river
cls = np.zeros((N, N), np.uint8); cls[fen] = 1; cls[mere] = 2; cls[riv] = 3
H9[mere] = np.minimum(H9[mere], 0.2)
hc = np.clip(np.round(H9 * 100), -32768, 32767).astype("<i2")
places = {k: list(loc(*ij(*v))) for k, v in PL.items()}
out = {"n": N, "dx": DX, "x0": round(-pc * DX, 1), "z0": round(-pr * DX, 1), "water": 0.9, "h": base64.b64encode(hc.tobytes()).decode(), "c": base64.b64encode(cls.tobytes()).decode(),
       "river": river, "causeway": causeway, "causewayLen": round(L), "causewayBearing": bearing, "places": places}
open(os.path.join(HERE, "../fens_data.js"), "w").write("// generated by src/make_fens.py (sources and estimates in its header)\nconst FENS = " + json.dumps(out) + ";\n")
print("fen cells", int(fen.sum()), "mere", int(mere.sum()), "river pts", len(river), "causeway", round(L), "m at", bearing, "deg; ends", causeway, "places", places)
print("h range dry %.1f..%.1f" % (H9[~fen].min(), H9[~fen].max()))
np.save("/tmp/fens_preview.npy", np.stack([H9, cls.astype(float)]))
