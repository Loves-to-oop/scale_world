# make_bed.py -- the riverbed and banks of the Chain of Rocks reach for cor.html, on a 5 m grid, from:
#   land: USGS 3DEP 1 m DEM (NAVD88 m; hydro-flattened over water, so its water areas are only used to find the river)
#   river: USACE St. Louis District eHydro hydrographic surveys 2013-2026, latest sounding per 5 m cell, in feet below the 2014 Low Water
#          Reference Plane; converted to NAVD88 with LWRP2014 = 389.3 ft above the low-water dam (calibrated here against the I-270 plans'
#          riverbed profile, 1,112 soundings of Aug 4, 2021; agrees with the drillers' October 2020 river levels, 388.5-390 ft, and the 1933
#          plane, ~390.3 ft) and 385 ft below it (ESTIMATED: the St. Louis low-water level and a typical low-water slope; the table itself
#          was not found)
#   gaps (no soundings: the Missouri-side half between the old bridge and the dam, around the intake towers, by the banks): a smooth
#          (harmonic) fill between the soundings and the low-water shoreline (the plane + 0.3 m), with the I-270 plans' riverbed at the pier sites and the 1937 section
#          along the old bridge (WES TM 104-1, plate 4) as fixed points; marked "interpolated"
#   rock: a limestone surface dipping from the Missouri bank to the Illinois bank, from the I-270 pier table's top of rock and the 1937
#          "approximate rock surface" along the old bridge; where the bed reaches it, the bed is rock
# Writes ../bed.js: const COR_BED = { nx, nz, x0, z0, dx, h: base64 Int16 (cm above 90 m), f: base64 Uint8 (bits 0-1 source:
#   0 land lidar, 1 survey, 2 interpolated; bit 2 rock), lwrp, ... }
import numpy as np, tifffile, json, base64, re, os
from scipy import ndimage, sparse
from scipy.sparse.linalg import spsolve
from scipy.interpolate import griddata
R = "/tmp/research/cor_sub/"; HERE = os.path.dirname(os.path.abspath(__file__)); FT = 0.3048
E0, N0 = 745667.04, 4294437.71   # the I-270 site (38.764475 N, 90.172529 W) in UTM 15N
DX = 5.0; EMIN, EMAX, NMIN, NMAX = 744300, 747000, 4292000, 4295200
nx, nz = int((EMAX - EMIN) / DX), int((NMAX - NMIN) / DX)
E = EMIN + (np.arange(nx) + 0.5) * DX; N = NMAX - (np.arange(nz) + 0.5) * DX   # row 0 = north
EE, NN = np.meshgrid(E, N)
LW_UP, LW_DN = 389.3 * FT, 385.0 * FT
def upstream(e, n):   # north of the dam line (OSM weir way 575158400, checked against the lidar water step)
    yl = np.where(e < 745289, np.interp(e, [744859, 745289], [4293677, 4293703]), np.interp(e, [745289, 745749], [4293703, 4293543])); return n > yl
UP = upstream(EE, NN)

# land
dem = tifffile.imread(R + "dem/3dep_1m_NAD83_UTM15N_NAVD88m_742500_4290000_748500_4298000.tif").astype(np.float64)
c0, r0 = int(EMIN - 742500), int(4298000 - NMAX); sub = dem[r0:r0 + nz * 5, c0:c0 + nx * 5]
land = sub.reshape(nz, 5, nx, 5).mean(axis=(1, 3)); rough = sub.reshape(nz, 5, nx, 5).std(axis=(1, 3))
water = (rough < 0.015) & (land < 122.8)   # hydro-flattened: flat and at the river's level
water = ndimage.binary_opening(water, iterations=1); water = ndimage.binary_fill_holes(ndimage.binary_closing(water, iterations=2))
lab, n = ndimage.label(water); sizes = ndimage.sum(water, lab, range(1, n + 1)); water = lab == (1 + int(np.argmax(sizes)))   # the river only
# survey
srv = tifffile.imread(R + "ehydro/ehydro_latest_depth_m_below_LWRP2014_5m_UTM15N.tif").astype(np.float64)   # metres, positive down; origin 742500/4298000
s = srv[int((4298000 - NMAX) / 5):int((4298000 - NMAX) / 5) + nz, int((EMIN - 742500) / 5):int((EMIN - 742500) / 5) + nx]
have = np.isfinite(s) & (np.abs(s) < 60)
bed = np.where(UP, LW_UP, LW_DN) - np.where(have, s, 0)
h = np.where(water, np.nan, land); src = np.zeros((nz, nx), np.uint8)
inriver = water | (have & (bed < land))
h[have & inriver] = bed[have & inriver]; src[have & inriver] = 1
# fixed points in the gaps: the I-270 pier table (EB line; ground before construction), and the 1937 bed along the old bridge
fit = json.load(open(R + "i270_sta_fit.json")); cx, cy = np.array(fit["cx"]), np.array(fit["cy"])
bsrc = open(os.path.join(HERE, "../../i270_data/bridge_data.js")).read()
st = json.loads(re.search(r"stations:\s*(\[.*?\]\]),", bsrc, re.S).group(1)); piers = json.loads(re.search(r"piers:\s*(\[.*?\]\]),", bsrc, re.S).group(1))
fixed = []
for k, p in enumerate(piers):
    sm = st[k + 1][1] * FT; e, nn = cx @ [sm, 0, 1], cy @ [sm, 0, 1]; fixed.append((e, nn, p[3] * FT, p[4] * FT))
# old bridge piers (OSM nodes), and the 1937 section: bed about 388-392 ft (MGL ~ NAVD88 + 0.2) at piers 3-6 on the Missouri side
OLD = [(-90.17988, 38.76326), (-90.17901, 38.76258), (-90.17813, 38.76190), (-90.17725, 38.76123), (-90.17636, 38.76054), (-90.17408, 38.75987), (-90.17179, 38.75918)]
from pyproj import Transformer
T = Transformer.from_crs(4326, 26915, always_xy=True); OLDU = [T.transform(*q) for q in OLD]
hint = [(e, nn, 390.0 * FT) for (e, nn) in OLDU[1:4]]
for (e, nn, g, _) in fixed + [(a, b, c, None) for a, b, c in hint]:
    j, i = int((NMAX - nn) / DX), int((e - EMIN) / DX)
    if 0 <= i < nx and 0 <= j < nz and water[j, i] and src[j, i] != 1: h[j, i] = g; src[j, i] = 1 if False else 3   # 3: plan/1937 point (stored as interpolated)
# harmonic fill of the river cells without data
unk = water & ~np.isfinite(h)
idx = -np.ones((nz, nx), int); idx[unk] = np.arange(unk.sum()); M = unk.sum()
rows, cols, vals, rhs = [], [], [], np.zeros(M)
for j, i in zip(*np.nonzero(unk)):
    r = idx[j, i]; rows.append(r); cols.append(r); vals.append(4.0)
    for dj, di in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        jj, ii = min(max(j + dj, 0), nz - 1), min(max(i + di, 0), nx - 1)
        if unk[jj, ii]: rows.append(r); cols.append(idx[jj, ii]); vals.append(-1.0)
        else: rhs[r] += h[jj, ii] if np.isfinite(h[jj, ii]) else (LW_UP if UP[jj, ii] else LW_DN) + 0.3   # at a bank: the low-water shoreline
A = sparse.csr_matrix((vals, (rows, cols)), shape=(M, M)); h[unk] = spsolve(A, rhs); src[unk] = 2; src[src == 3] = 2
h[~np.isfinite(h)] = land[~np.isfinite(h)]
h[unk] = np.minimum(h[unk], 392.0 * FT)   # gap fill kept within the documented range there (1937 section 388-392 ft; I-270 pier table 383.6-400 ft)
# between survey lines (within 40 m of a sounding) the fill is close to measured; farther, it is a guess: keep the two apart
dist = ndimage.distance_transform_edt(~(have & inriver)) * DX
src[(src == 2) & (dist <= 40)] = 1
# rock: the I-270 pier table's top of rock along the bridge line, the 1937 approximate rock surface along the old bridge (about 388 ft
# under its piers 3-5, falling to about 362 east of pier 8), extended up- and downstream along the river (the 1939 study: the ledge slopes
# from the Missouri bank toward the Illinois bank)
pts = [(e, nn, r) for (e, nn, _, r) in fixed]
for q, r in zip(OLDU, [389, 388, 388, 388, 380, 362, 360]): pts.append((q[0], q[1], r * FT))
P = np.array(pts); along = np.array([-0.276, -0.958]) * 900   # roughly downstream: carry the cross-section up and down the river
ext = np.vstack([P[:, :3] + [along[0] * s, along[1] * s, 0] for s in (-1.2, 0, 1.2)])
rock = griddata(ext[:, :2], ext[:, 2], (EE, NN), method="linear"); rock2 = griddata(ext[:, :2], ext[:, 2], (EE, NN), method="nearest"); rock = np.where(np.isfinite(rock), rock, rock2)
rock = ndimage.gaussian_filter(rock, 6)
isrock = water & (h - rock < 0.35)
h = np.where(water & (h < rock), rock, h)
flags = (src & 3) | (isrock.astype(np.uint8) << 2)
x0 = EMIN - E0 + DX / 2; z0 = N0 - NMAX + DX / 2   # local x east, z south: row j is z = z0 + j*dx
hc = np.clip(np.round((h - 90.0) * 100), -32768, 32767).astype("<i2")
out = {"nx": nx, "nz": nz, "x0": round(x0, 2), "z0": round(z0, 2), "dx": DX, "lwrpUp": LW_UP, "lwrpDn": LW_DN, "h": base64.b64encode(hc.tobytes()).decode(), "f": base64.b64encode(flags.tobytes()).decode(),
       "dam": [[round(e - E0, 1), round(N0 - n, 1)] for e, n in [(744859, 4293677), (745289, 4293703), (745749, 4293543)]], "oldPiers": [[round(e - E0, 1), round(N0 - n, 1)] for e, n in OLDU],
       "towers": [[round(e - E0, 1), round(N0 - n, 1)] for e, n in [(745312.15, 4293758.46), (745517.53, 4293840.36)]], "rapids": [round(745439.69 - E0, 1), round(N0 - 4293656.86, 1)],
       "staFit": {"cx": list(cx), "cy": list(cy), "E0": E0, "N0": N0}}
open(os.path.join(HERE, "../bed.js"), "w").write("// generated by src/make_bed.py (sources in its header)\nconst COR_BED_RAW = " + json.dumps(out) + ";\n")
print("grid", nx, nz, "river cells", int(water.sum()), "surveyed", int((src == 1).sum()), "interpolated", int((src == 2).sum()), "rock cells", int(isrock.sum()))
print("bed in river: min %.1f max %.1f ft" % (np.nanmin(h[water]) / FT, np.nanmax(h[water]) / FT))
np.save("/tmp/cor_bed_preview.npy", np.stack([h, flags.astype(float), water.astype(float)]))
