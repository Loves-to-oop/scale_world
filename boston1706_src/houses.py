# the houses: along each street, wherever Bonner (1722) draws buildings on that frontage, a lot and a house; thinned to the town of
# 1706 (about 1,100-1,500 houses, against Bonner's 1722 town of some 12,000 people), keeping the old centre and North End full
import sys, json, math, random, numpy as np; sys.path.insert(0, '.')
from common_b import *; from tps import xz2px
from PIL import Image; Image.MAX_IMAGE_PIXELS = None
from scipy import ndimage
im = np.asarray(Image.open(G + 'bonner1722_NYPL_affine_EPSG4326.jpg').convert('L')).astype(np.float32); H, W = im.shape
inkd = ndimage.uniform_filter((im < 150).astype(np.float32), 11)
t = json.load(open('terrain.json'))['fine']; land = np.asarray(Image.open('terrain_fine.png'))[..., 2] > 128
def onland(x, z): i, j = int((z - t['z0']) / t['d']), int((x - t['x0']) / t['d']); return 0 <= i < land.shape[0] and 0 <= j < land.shape[1] and land[i, j]
S = json.load(open('streets1706.json'))
HW = {'main': 4.5, 'street': 3.5, 'lane': 2.2, 'square': 5}
rnd = random.Random(1706)
occ = set(); ok_ = lambda x, z: (int(x // 2), int(z // 2)) not in occ
def mark(x, z, L, Wd, yaw, pad=0.6):
    c, s = math.cos(yaw), math.sin(yaw)
    for u in np.arange(-L / 2 - pad, L / 2 + pad + 0.1, 1.5):
        for v in np.arange(-Wd / 2 - pad, Wd / 2 + pad + 0.1, 1.5): occ.add((int((x + u * c + v * s) // 2), int((z - u * s + v * c) // 2)))
def free(x, z, L, Wd, yaw):
    c, s = math.cos(yaw), math.sin(yaw)
    for u in np.arange(-L / 2, L / 2 + 0.1, 1.5):
        for v in np.arange(-Wd / 2, Wd / 2 + 0.1, 1.5):
            px, pz = x + u * c + v * s, z - u * s + v * c
            if (int(px // 2), int(pz // 2)) in occ or not onland(px, pz): return False
    return True
# the street areas themselves are kept clear
for k, old, n, P in S['streets']:
    for i in range(len(P) - 1):
        (ax, az), (bx, bz) = P[i], P[i + 1]; L = math.hypot(bx - ax, bz - az)
        for f in np.arange(0, L, 1.0):
            x, z = ax + (bx - ax) * f / L, az + (bz - az) * f / L
            for o in np.arange(-HW[k] + 1.2, HW[k] - 1.1, 1.0): occ.add((int((x - (bz - az) / L * o) // 2), int((z + (bx - ax) / L * o) // 2)))
houses = []; STAT = {'try': 0, 'ink': 0}
order = sorted(S['streets'], key=lambda s: {'main': 0, 'street': 1, 'square': 2, 'lane': 3}[s[0]])
for k, old, n, P in order:
    for side in (-1, 1):
        acc = 0.0; seg = []
        for i in range(len(P) - 1):
            (ax, az), (bx, bz) = P[i], P[i + 1]; L = math.hypot(bx - ax, bz - az)
            if L < 0.5: continue
            ux, uz = (bx - ax) / L, (bz - az) / L; nx, nz = -uz * side, ux * side; f = 0.0
            while f < L:
                w = rnd.uniform(5.5, 9.0) if k != 'main' else rnd.uniform(6, 9.5); d = rnd.uniform(8, 12) if k != 'lane' else rnd.uniform(6, 10)
                off = HW[k] + 0.6 + d / 2; cx, cz = ax + ux * (f + w / 2) + nx * off, az + uz * (f + w / 2) + nz * off
                # does Bonner draw buildings here?
                probe = xz2px([(ax + ux * (f + w / 2) + nx * o, az + uz * (f + w / 2) + nz * o) for o in (HW[k] + 4, HW[k] + 8, HW[k] + 12)])
                vals = [inkd[int(py), int(px)] for px, py in probe if 8 < px < W - 8 and 8 < py < H - 8]
                STAT['try'] += 1
                core = math.hypot(cx - 100, cz + 250) < 520 or math.hypot(cx - 430, cz + 880) < 360
                if (vals and max(vals) > 0.15) or (core and k in ('main', 'street')):
                    STAT['ink'] += 1; yaw = -math.atan2(uz, ux)
                    if free(cx, cz, w, d, yaw): mark(cx, cz, w, d, yaw); houses.append([round(cx, 1), round(cz, 1), round(w, 1), round(d, 1), round(yaw, 3), k, n or old])
                    f += w + (rnd.uniform(0.5, 2.5) if rnd.random() < 0.2 else 0.15)
                else: f += 1.5
print('candidate houses', len(houses), STAT)
# behind the frontages: back houses, shops, warehouses and barns where Bonner draws buildings inside the blocks
from scipy.spatial import cKDTree
segs = []
for k, old, n, P in S['streets']:
    for i in range(len(P) - 1): segs.append((P[i], P[i + 1]))
mid = cKDTree([((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for a, b in segs]); nb = 0
for gz in np.arange(-1600, 2400, 9.0):
    for gx in np.arange(-1500, 1300, 9.0):
        x, z = gx + rnd.uniform(-2, 2), gz + rnd.uniform(-2, 2)
        if not onland(x, z): continue
        px, py = xz2px([(x, z)])[0]
        if not (8 < px < W - 8 and 8 < py < H - 8) or inkd[int(py), int(px)] < 0.34: continue
        _, i = mid.query((x, z)); (ax, az), (bx, bz) = segs[i]; yaw = -math.atan2(bz - az, bx - ax); w, d = rnd.uniform(4.5, 8), rnd.uniform(4.5, 7)
        if free(x, z, w, d, yaw): mark(x, z, w, d, yaw, 0.8); houses.append([round(x, 1), round(z, 1), round(w, 1), round(d, 1), round(yaw, 3), 'back', '']); nb += 1
print('behind the frontages', nb)
# thinning to 1706: the town grew most at its edges after 1706 (the South End, the West End, the Neck)
def keep_p(x, z):
    core = math.hypot(x - 100, z + 250)   # the centre, about the Town House
    north = math.hypot(x - 450, z + 900)
    return 0.95 if core < 450 or north < 380 else 0.72 if core < 800 else 0.45
kept = [h for h in houses if rnd.random() < keep_p(h[0], h[1])]
print('houses kept for 1706', len(kept))
json.dump(kept, open('houses1706.json', 'w'))
