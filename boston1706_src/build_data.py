# writes boston1706_data.js: the ground, the streets and houses of January 1706 (see boston1706_src/README.md)
import json, base64, os
T = json.load(open('terrain.json')); S = json.load(open('streets1706.json')); Hs = json.load(open('houses1706.json'))
url = lambda f: "data:image/png;base64," + base64.b64encode(open(f, 'rb').read()).decode()
J = lambda o: json.dumps(o, separators=(',', ':'))
out = ['// boston1706_data.js -- the ground, streets and houses of Boston on 17 January 1706 (Gregorian; 6 January 1705/6 Julian).',
 '// Ground: USGS 3DEP elevations (AWS Terrain Tiles) inside the 1630 shoreline (Leventhal Map & Education Center, "Historic Boston Shoreline", public domain),',
 '// the hills later cut down raised again to their recorded heights (Shurtleff 1871; Memorial History of Boston 1880): metres above the sea of 1706,',
 '// packed as PNG: (height + 20) x 256 in red (high byte) and green; blue = land. Streets: today\'s streets (OpenStreetMap, ODbL) that follow the streets',
 '// named by the selectmen on 3 May 1708 (Record Commissioners vol. 8), and lost streets traced off John Bonner\'s plan of 1722 (public domain). Houses:',
 '// where Bonner draws buildings, thinned to the smaller town of 1706. Metres east (x) and south (z) of the Old South Meeting House, 42.35717 N, 71.05840 W.']
for k in ('fine', 'coarse'):
    t = T[k]; out.append(f"const B_TERRAIN_{k.upper()} = {{ x0: {t['x0']}, z0: {t['z0']}, d: {t['d']}, w: {t['w']}, h: {t['h']}, png: \"{url('terrain_' + k + '.png')}\" }};")
out.append('const B_STREETS = ' + J([[s[0], s[1], s[2], [v for p in s[3] for v in p]] for s in S['streets']]) + ';   // [kind, 1708 name, today\'s name, x,z,...]')
out.append('const B_CREEK = ' + J([[v for p in c for v in p] for c in S['creek']]) + ';')
out.append('const B_HOUSES = ' + J([[h[0], h[1], h[2], h[3], h[4], h[5]] for h in Hs]) + ';   // [x, z, frontage, depth, yaw, street kind or "back"]')
import sys; sys.path.insert(0, '.')
from common_b import toXZ
d = json.load(open('osm_roads.json')); cw = [e for e in d['elements'] if e['tags'].get('name') == 'Causeway Street' and e['tags'].get('highway') not in ('footway', 'cycleway')]
cw.sort(key=lambda e: -len(e['geometry'])); cpts = [v for g in cw[0]['geometry'] for v in (round(toXZ(g['lat'], g['lon'])[0], 1), round(toXZ(g['lat'], g['lon'])[1], 1))]
out.append('const B_CAUSEWAY = ' + J(cpts) + ';   // the Mill Pond dam (the North Causeway, 1643), on the line of today\'s Causeway Street')
open('/Users/scottfraundorf/Desktop/scale_world/boston1706_data.js', 'w').write('\n'.join(out) + '\n')
print(os.path.getsize('/Users/scottfraundorf/Desktop/scale_world/boston1706_data.js') // 1024, 'KB')
