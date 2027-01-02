# local registration of Bonner 1722 (the NYPL scan, already affinely warped to lon/lat) to today's surviving streets:
# in each 400 px window, the shift that best lays today's old streets (named in the 1708 street list) along the map's open
# street spaces (no ink); the shifts smoothed into a field
import sys, json, numpy as np; sys.path.insert(0, '.')
from common_b import *
from PIL import Image, ImageDraw; Image.MAX_IMAGE_PIXELS = None
from scipy import ndimage
im = np.asarray(Image.open(G + 'bonner1722_NYPL_affine_EPSG4326.jpg').convert('L')).astype(np.float32)
H, W = im.shape
ink = (im < 165).astype(np.float32); inkd = ndimage.gaussian_filter(ink, 3)
openness = 1 - np.clip(inkd * 3, 0, 1)
ring = ndimage.gaussian_filter(ink, 14)
openness = openness * np.clip(ring * 5, 0, 1)   # a street: open paper with buildings close on either side (not the open harbour or fields)
OLD = ["Washington Street", "State Street", "Court Street", "Milk Street", "Water Street", "School Street", "Summer Street", "Winter Street", "Essex Street", "Boylston Street", "Bromfield Street", "West Street", "Tremont Street", "Hanover Street", "North Street", "Salem Street", "Prince Street", "Fleet Street", "Richmond Street", "Cross Street", "Charter Street", "Kilby Street", "Devonshire Street", "Batterymarch Street", "Beacon Street", "Moon Street", "North Square", "Garden Court Street", "Sun Court Street", "Unity Street", "Tileston Street", "Bennet Street", "Parmenter Street", "Salutation Street", "Snow Hill Street", "Hull Street", "Margaret Street", "Wendell Street", "Oliver Street", "High Street", "Purchase Street", "Bedford Street", "Chauncy Street", "Avery Street", "Beach Street", "Harrison Avenue", "Kingston Street", "Lincoln Street", "Congress Street", "Water Street", "Broad Street", "Merchants Row", "Elm Street", "Exchange Street", "Province Street", "Chardon Street", "Hawley Street", "Arch Street", "Otis Street", "Washington Street"]
d = json.load(open('osm_roads.json'))
S = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(S)
for e in d['elements']:
    t = e['tags']
    if t.get('name') in OLD and t.get('highway') in ('residential', 'primary', 'secondary', 'tertiary', 'unclassified', 'pedestrian', 'living_street', 'service'):
        dr.line([bpx(g['lat'], g['lon']) for g in e['geometry']], fill=255, width=7)
S = np.asarray(S).astype(np.float32) / 255
step, win, R = 200, 500, 130
ys = list(range(win // 2, H - win // 2, step)); xs = list(range(win // 2, W - win // 2, step))
shift = np.full((len(ys), len(xs), 2), np.nan); qual = np.zeros((len(ys), len(xs)))
for a, cy in enumerate(ys):
    for b, cx in enumerate(xs):
        s = S[cy - win // 2:cy + win // 2, cx - win // 2:cx + win // 2]
        if s.sum() < 400: continue
        best = (-1, 0, 0); scores = []
        for dy in range(-R, R + 1, 8):
            for dx in range(-R, R + 1, 8):
                y0, x0 = cy - win // 2 + dy, cx - win // 2 + dx
                if y0 < 0 or x0 < 0 or y0 + win > H or x0 + win > W: continue
                o = openness[y0:y0 + win, x0:x0 + win]; v = (s * o).sum() / s.sum(); scores.append(v)
                if v > best[0]: best = (v, dx, dy)
        sc = np.array(scores); qual[a, b] = best[0] - np.median(sc)
        shift[a, b] = best[1], best[2]
np.save('shift.npy', shift); np.save('qual.npy', qual); json.dump({'ys': ys, 'xs': xs}, open('shift_grid.json', 'w'))
ok = ~np.isnan(shift[..., 0]) & (qual > 0.08)
print('windows', ok.sum(), 'of', (~np.isnan(shift[..., 0])).sum(), 'median shift', np.median(shift[ok], axis=0))
for a in range(len(ys)):
    print(' '.join(('%4d,%4d' % tuple(shift[a, b].astype(int))) if ok[a, b] else '    .    ' for b in range(len(xs))))
