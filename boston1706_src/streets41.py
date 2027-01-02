# the streets of January 1706: today's streets that follow the streets named in the town's list of 3 May 1708 (Record Commissioners
# vol. 8, pp. 49-54), clipped to the land of the time; and the streets since lost, traced off Bonner's plan of 1722 (through the spline)
import sys, json, math, numpy as np; sys.path.insert(0, '.')
from common_b import *; from tps import px2xz
from PIL import Image
t = json.load(open('terrain.json'))['fine']; land = np.asarray(Image.open('terrain_fine.png'))[..., 2] > 128
def onland(x, z): i, j = int((z - t['z0']) / t['d']), int((x - t['x0']) / t['d']); return 0 <= i < land.shape[0] and 0 <= j < land.shape[1] and land[i, j]
# 1708 name -> today's street (and limits where today's street runs further than the old one)
MAP = {  # modern name: (1708 name, kind, clip function of lat/lon or None)
 "Washington Street": ("Orange / Newbury / Marlborough Street and Cornhill", "main", None),
 "Beach Street": ("Beech Street", "street", None), "Essex Street": ("Essex Street", "street", None),
 "Boylston Street": ("Frog Lane", "lane", lambda la, lo: lo > -71.0715), "Bedford Street": ("Pond Street / Blind Lane", "street", None),
 "Kingston Street": ("Short Street", "lane", None), "West Street": ("West Street", "street", None), "Winter Street": ("Winter Street", "street", None),
 "Summer Street": ("Summer Street", "street", None), "South Street": ("South Street", "street", None), "Bromfield Street": ("Rawson's Lane", "lane", None),
 "Milk Street": ("Milk Street (Fort Street before 1708)", "street", None), "Hawley Street": ("Bishop's Alley", "lane", None),
 "Federal Street": ("Long Lane", "lane", lambda la, lo: la > 42.3545), "Oliver Street": ("Oliver's Street", "lane", None), "High Street": ("Cow Lane", "lane", None),
 "Purchase Street": ("Belcher's Lane", "lane", None), "Batterymarch Street": ("Battery March", "street", None),
 "School Street": ("School Street", "street", None), "Beacon Street": ("Beacon Street", "street", None), "Park Street": ("Centry Street", "lane", None),
 "Spring Lane": ("Spring Lane", "lane", None), "Water Street": ("Water Street", "street", None),
 "Devonshire Street": ("Pudding Lane / Joyliffe's Lane", "lane", lambda la, lo: la > 42.3567),
 "State Street": ("King Street (the Town House street)", "main", None), "Court Street": ("Queen Street (Prison Lane)", "street", None),
 "Tremont Street": ("Tra Mount Street / Common Street", "street", lambda la, lo: la > 42.3522),
 "Congress Street": ("Leverett's Lane", "lane", lambda la, lo: 42.3576 < la < 42.3590),
 "Kilby Street": ("Mackerel Lane", "lane", lambda la, lo: la > 42.3572), "Sudbury Street": ("Sudbury Street", "street", None), "Cambridge Street": ("Cambridge Street", "street", None),
 "Exchange Street": ("Shrimpton's Lane", "lane", None), "Merchants Row": ("Merchants Row", "lane", None), "Union Street": ("Union Street (Green Dragon Lane)", "street", None),
 "Marshall Street": ("Marshall's Lane", "lane", None), "Salt Lane": ("Salt Lane", "lane", None), "Elm Street": ("Wing's Lane", "lane", None),
 "North Street": ("Ann / Fish / Ship Street", "street", None), "Salem Street": ("Back Street / Salem Street", "street", None), "Cross Street": ("Cross Street", "street", None),
 "Richmond Street": ("Beer Lane / Wood Lane", "lane", None), "Prince Street": ("Prince Street", "street", None), "Fleet Street": ("Fleet Street", "street", None),
 "North Square": ("Clark's Square", "square", None), "Sun Court Street": ("Sun Court", "lane", None), "Moon Street": ("Moon Street", "lane", None),
 "Garden Court Street": ("Garden Court", "lane", None), "Charter Street": ("Charter Street", "street", None), "Snow Hill Street": ("Snow Hill", "street", None),
 "Hull Street": ("Hull Street", "lane", None), "Bennet Street": ("Bennet Street", "lane", None), "Tileston Street": ("Love Street", "lane", None),
 "Salutation Street": ("Salutation Alley", "lane", None), "Battery Street": ("Battery Alley", "lane", None), "Commercial Street": ("Lynn Street / Ferry Way", "street", None),
 "Hanover Street": ("Middle Street / North Street (Hanover Street from the Mill Bridge south)", "street", lambda la, lo: la > 42.3612)}
# lost streets, traced on Bonner (pixels of the affinely warped NYPL scan)
TRACE = [
 ("Cornhill, north end (King Street to the Dock)", "street", [(2555, 2460), (2552, 2330), (2548, 2240)]),
 ("Dock Square", "square", [(2510, 2250), (2545, 2238), (2590, 2240)]),
 ("Hanover Street (to the Mill Bridge)", "street", [(2350, 2290), (2338, 2160), (2342, 2050), (2372, 1960), (2412, 1895)]),
 ("Brattle Street", "lane", [(2385, 2420), (2383, 2280), (2392, 2140)]),
 ("Wing's Lane", "lane", [(2525, 2205), (2445, 2112), (2380, 2080)]),
 ("Corn Market", "lane", [(2590, 2245), (2640, 2250), (2690, 2252)]),
 ("Crooked Lane", "lane", [(2520, 2455), (2512, 2330), (2530, 2255)])]
d = json.load(open('osm_roads.json')); OUT = []
def densify(L, ds=4):
    o = [L[0]]
    for i in range(1, len(L)):
        (ax, az), (bx, bz) = L[i - 1], L[i]; n = max(1, int(math.hypot(bx - ax, bz - az) / ds)); o += [(ax + (bx - ax) * k / n, az + (bz - az) * k / n) for k in range(1, n + 1)]
    return o
for e in d['elements']:
    tg = e['tags']; n = tg.get('name'); hw = tg.get('highway')
    if n not in MAP or hw in ('footway', 'cycleway', 'steps', 'motorway', 'motorway_link') or tg.get('tunnel') == 'yes': continue
    old, kind, clip = MAP[n]; pts = []
    for g in e['geometry']:
        ok = (clip is None or clip(g['lat'], g['lon']))
        x, z = toXZ(g['lat'], g['lon']); ok = ok and onland(x, z)
        if ok: pts.append((round(x, 1), round(z, 1)))
        elif len(pts) > 1: OUT.append([kind, old, n, pts]); pts = []
        else: pts = []
    if len(pts) > 1: OUT.append([kind, old, n, pts])
for old, kind, P in TRACE:
    xz = px2xz(np.array(P, float)); OUT.append([kind, old, "", [(round(float(x), 1), round(float(z), 1)) for x, z in xz]])
# Mill Creek: the tidal canal cut across the North End (Blackstone Street follows its line), with the Mill Bridge and the Draw Bridge
creek = [[(round(toXZ(g['lat'], g['lon'])[0], 1), round(toXZ(g['lat'], g['lon'])[1], 1)) for g in e['geometry']] for e in d['elements'] if e['tags'].get('name') == 'Blackstone Street' and e['tags'].get('highway') not in ('footway',)]
json.dump({'streets': OUT, 'creek': creek}, open('streets1706.json', 'w'))
import collections; print(len(OUT), collections.Counter(s[0] for s in OUT), 'creek pieces', len(creek))
