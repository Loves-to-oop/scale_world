# the ground of Boston in 1706: today's USGS elevations (3DEP, through the AWS Terrain Tiles) inside the 1630 shoreline (Leventhal Center,
# "Historic Boston Shoreline", public domain), the hills that were cut down later raised again to their recorded heights (Shurtleff 1871;
# Memorial History 1880), and water or tidal flat outside. Heights in metres above the sea of 1706 (about 0.4 m below today's datum).
import sys, json, math, numpy as np; sys.path.insert(0, '.')
from common_b import *
from PIL import Image, ImageDraw
from scipy import ndimage
Z = 15
def tile(lat, lon): n = 2 ** Z; x = (lon + 180) / 360 * n; r = math.radians(lat); y = (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * n; return x, y
import glob
T = {}
for f in glob.glob('dem/15_*.png'):
    _, X, Y = f[4:-4].split('_'); a = np.asarray(Image.open(f).convert('RGB')).astype(np.float64); T[(int(X), int(Y))] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
def dem(lat, lon):
    x, y = tile(lat, lon); X, Y = int(x), int(y); a = T.get((X, Y))
    if a is None: return 0.0
    px, py = (x - X) * 256 - 0.5, (y - Y) * 256 - 0.5; i, j = int(np.clip(py, 0, 254)), int(np.clip(px, 0, 254)); u, v = np.clip(px - j, 0, 1), np.clip(py - i, 0, 1)
    return (a[i, j] * (1 - u) + a[i, j + 1] * u) * (1 - v) + (a[i + 1, j] * (1 - u) + a[i + 1, j + 1] * u) * v
SEA = -0.4   # 1706 mean sea level on today's datum, about [INF]
def grid(x0, x1, z0, z1, d):
    nx, nz = int((x1 - x0) / d) + 1, int((z1 - z0) / d) + 1
    xs = x0 + np.arange(nx) * d; zs = z0 + np.arange(nz) * d
    H = np.array([[dem(*toLL(x, z)) for x in xs] for z in zs]) - SEA
    # land: the 1630 shoreline
    sh = json.load(open(G + 'mapworks_source/dkgsjlciz/Historic-Shoreline-1630.geojson'))
    im = Image.new('L', (nx, nz), 0); dr = ImageDraw.Draw(im)
    for f in sh['features']:
        for poly in f['geometry']['coordinates']:
            dr.polygon([((toXZ(la, lo)[0] - x0) / d, (toXZ(la, lo)[1] - z0) / d) for lo, la in poly[0]], fill=255)
            for hole in poly[1:]: dr.polygon([((toXZ(la, lo)[0] - x0) / d, (toXZ(la, lo)[1] - z0) / d) for lo, la in hole], fill=0)
    land = np.asarray(im) > 128
    din = ndimage.distance_transform_edt(land) * d; dout = ndimage.distance_transform_edt(~land) * d
    # the shore: land rises from about 1 m at the water's edge; water deepens offshore (flats first)
    Hl = np.minimum(H, 1.0 + din * 0.1); Hw = -0.5 - np.minimum(4.0, dout / 70.0)
    H = np.where(land, np.maximum(Hl, 0.5), Hw)
    return xs, zs, H, land
HILLS = [  # name, lat, lon, top (m above the 1706 sea), flat radius, foot radius: [SRC] heights, [INF] shapes
    ("Beacon (Centry) Hill, 138 ft", 42.3593, -71.0634, 42.5, 16, 330),
    ("Cotton (Pemberton) Hill", 42.3596, -71.0607, 27.0, 12, 200),
    ("West Hill (Mount Vernon)", 42.3583, -71.0683, 33.0, 20, 280),
    ("Fort Hill, 80 ft", 42.3557, -71.0530, 24.8, 18, 190),
    ("Copp's Hill, 50 ft", 42.3672, -71.0560, 15.8, 30, 160)]
def hills(xs, zs, H, land):
    """each cut-down hill gets back the height it lost: the difference at its summit, spread smoothly over its slopes, so the ridge between
    the summits keeps its form"""
    X, Zg = np.meshgrid(xs, zs); H0 = H.copy()
    for n, la, lo, top, r0, R in HILLS:
        x, z = toXZ(la, lo); i = np.argmin(np.abs(zs - z)); j = np.argmin(np.abs(xs - x)); lost = top - H0[max(0, i - 2):i + 3, max(0, j - 2):j + 3].max()
        if lost <= 0: continue
        dd = np.hypot(X - x, Zg - z); t = np.clip((dd - r0) / (R - r0), 0, 1); w = 1 - t * t * (3 - 2 * t)
        H = np.where(land, H + lost * w, H)
    return H
if __name__ == '__main__':
    out = {}
    for name, (x0, x1, z0, z1, d) in {'fine': (-1800, 1400, -1900, 2700, 4), 'coarse': (-5000, 5000, -5000, 6000, 20)}.items():
        xs, zs, H, land = grid(x0, x1, z0, z1, d); H = hills(xs, zs, H, land)
        Hc = np.clip(np.round((H + 20) * 256), 0, 65535).astype(np.uint16)   # (h + 20 m) x 256 in 16 bits: red = high byte, green = low
        rgb = np.zeros(H.shape + (3,), np.uint8); rgb[..., 0] = Hc >> 8; rgb[..., 1] = Hc & 255; rgb[..., 2] = land * 255
        Image.fromarray(rgb).save(f'terrain_{name}.png', optimize=True); out[name] = dict(x0=x0, z0=z0, d=d, w=len(xs), h=len(zs))
        print(name, H.shape, 'max', H.max().round(1), 'min', H.min().round(1))
    json.dump(out, open('terrain.json', 'w'))
    for n, la, lo, *_ in HILLS: print(n, 'modern', round(dem(la, lo), 1))
