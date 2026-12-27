# assemble glen1941_data.js: terrain (from glencarbon_data.js), and the 1941 roads, railways, buildings, woods and ponds read off
# the USGS topographic maps (Edwardsville 1950 sheet from 1945 air photos, Wood River 1948, Collinsville 1937, Monks Mound 1935)
from common import *
import common, base64, io
from scipy.spatial import cKDTree
SRC='/Users/scottfraundorf/Desktop/scale_world/glencarbon_data.js'
src=open(SRC).read()
def const(name):
    i=src.find('const '+name+' = ')+len('const '+name+' = '); j=src.find(';\n',i); return src[i:j]
DEM14=const('DEM14'); DEM11=const('DEM11'); OSMB=OSM['B']
tint=np.load('tint.npy'); woods=np.load('woods.npy'); water=np.load('water.npy'); H,W=tint.shape
def at(mask,x,z):
    X,Y=px(x,z); X=int(X); Y=int(Y)
    return bool(mask[Y,X]) if 0<=X<W and 0<=Y<H else False
# map lettering that the building finder reads as squares (mosaic pixel boxes)
YOFF=round((MB['north']-38.816)*MB['height']/(MB['north']-MB['south']))   # the hand-read pixel positions below were read when the mosaic ended at 38.816 N
TEXT=[(a,b+YOFF,c,d+YOFF) for a,b,c,d in [(1690,2870,1870,2900),(1290,2955,1400,3020),(1640,2945,1880,2990),(1955,2765,2190,2800),(1110,2415,1240,2470),(1180,2600,1260,2900)]]
def intext(x,z):
    X,Y=px(x,z); return any(a<=X<=c and b<=Y<=d for a,b,c,d in TEXT)
# ---- roads
red=[l for l in json.load(open('red_lines.json'))]
def plen(l): return sum(math.hypot(l[i+1][0]-l[i][0],l[i+1][1]-l[i][1]) for i in range(len(l)-1))
ends=[(l[0],l[-1]) for l in red]
def connected(k):
    for e in ends[k]:
        for j,l in enumerate(red):
            if j==k: continue
            for p in l:
                if math.hypot(p[0]-e[0],p[1]-e[1])<14: return True
    return False
red=[l for k,l in enumerate(red) if (plen(l)>160 or (plen(l)>40 and connected(k))) and not all(intext(*p) for p in l)]
# join the traced pieces: the skeleton breaks at junctions, lettering and shields. A loose end carries straight on across a gap to the next
# piece's end (if the gap lines up), or meets the nearest point of another piece within 45 m (a junction)
def enddir(l,first):
    P=l if not first else l[::-1]; a=P[-1]; k=len(P)-1; 
    while k>0 and math.hypot(P[k][0]-a[0],P[k][1]-a[1])<25: k-=1
    b=P[k]; d=math.hypot(a[0]-b[0],a[1]-b[1]) or 1; return ((a[0]-b[0])/d,(a[1]-b[1])/d)
def nearest_on(l,p):
    best=(1e9,None)
    for i in range(len(l)-1):
        (ax,az),(bx,bz)=l[i],l[i+1]; dx,dz=bx-ax,bz-az; t=max(0,min(1,((p[0]-ax)*dx+(p[1]-az)*dz)/(dx*dx+dz*dz+1e-9))); q=(ax+dx*t,az+dz*t); d=math.hypot(p[0]-q[0],p[1]-q[1])
        if d<best[0]: best=(d,q)
    return best
red=[list(map(tuple,l)) for l in red]
for it in range(2):
    for k,l in enumerate(red):
        for first in (True,False):
            e=l[0] if first else l[-1]; u=enddir(l,first)
            if any(nearest_on(m,e)[0]<4 for j,m in enumerate(red) if j!=k): continue
            best=None
            for j,m in enumerate(red):
                if j==k: continue
                for f in (m[0],m[-1]):   # an end straight ahead across a gap
                    gx,gy=f[0]-e[0],f[1]-e[1]; gd=math.hypot(gx,gy)
                    if 4<gd<90 and (gx*u[0]+gy*u[1])/gd>0.85 and (best is None or gd<best[0]): best=(gd,f)
            if best is None:
                for j,m in enumerate(red):
                    if j==k: continue
                    d,q=nearest_on(m,e)
                    if d<45 and (best is None or d<best[0]) and ((q[0]-e[0])*u[0]+(q[1]-e[1])*u[1])>-0.3*d: best=(d,q)
            if best:
                q=(round(best[1][0],1),round(best[1][1],1))
                if first: l.insert(0,q)
                else: l.append(q)
# ends left loose within 70 m of another piece's end are joined; and where a shield or the railways at Peters hide the road for longer, the
# road is traced by hand off the map (mosaic pixels)
def unpx_(X,Y):
    lon=MB['west']+X/MB['width']*(MB['east']-MB['west']); lat=MB['north']-Y/MB['height']*(MB['north']-MB['south']); x,z=toXZ(lat,lon); return (x-common.DX,z-common.DZ)
MANUAL=[[(1300,3222),(1310,3280),(1322,3332)],          # Route 157 across the railways at Peters to Bypass 40
        [(2410,566),(2440,549),(2470,463),(2490,423),(2543,399),(2630,349)],  # US 66 past its shield, into Edwardsville
        [(2708,221),(2750,221),(2792,221)],                  # US 66 on St. Louis Street, into the town's streets
        [(1385,3335),(1350,3334),(1322,3332)],          # Bypass 40's end at Peters
        [(1202,2926),(1210,2960),(1222,2995),(1240,3060),(1258,3128)]]   # Route 157 across the join of the 1937 and 1950 sheets (drawn black, not red, on the 1937 sheet)
for M in MANUAL:
    pts=[unpx_(X,Y+YOFF) for X,Y in M]
    for idx in (0,-1):
        p=pts[idx]; best=None
        for l in red:
            d,q=nearest_on(l,p)
            if d<100 and (best is None or d<best[0]): best=(d,q)
        if best: pts[idx]=best[1]
    red.append([(round(x,1),round(z,1)) for x,z in pts])
for k,l in enumerate(red):
    for first in (True,False):
        e=l[0] if first else l[-1]
        if any(nearest_on(m,e)[0]<4 for j,m in enumerate(red) if j!=k): continue
        best=None
        for j,m in enumerate(red):
            if j==k: continue
            d,q=nearest_on(m,e)
            if d<80 and (best is None or d<best[0]): best=(d,q)
        if best:
            if first: l.insert(0,best[1])
            else: l.append(best[1])
print('red pieces joined',len(red))
def dens(l,ds=4):
    o=[l[0]]
    for i in range(1,len(l)):
        a,b=l[i-1],l[i]; n=max(1,int(math.hypot(b[0]-a[0],b[1]-a[1])/ds))
        o+= [(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n) for k in range(1,n+1)]
    return o
RP=np.array([p for l in red for p in dens(l)]); RT=cKDTree(RP)
K=json.load(open('road_keep.json'))['kept']
roads=[['hwy','',l] for l in red]
for rank,name,seg in K:
    if rank==6: continue
    P=dens(seg); d,ii=RT.query(P)
    if rank<=2 and (d<45).mean()>0.5: continue   # today's widened or realigned highway beside the 1941 one
    far=d>22; i=0
    while i<len(P):
        j=i
        while j<len(P) and far[j]==far[i]: j+=1
        if far[i]:
            run=P[i:j]
            if i>0: run=[tuple(RP[ii[i-1]])]+run
            if j<len(P): run=run+[tuple(RP[ii[j]])]
            if plen(run)>40:
                mid=run[len(run)//2]
                cls='street' if at(tint,*mid) else 'road'
                roads.append([cls,name,run])
        i=j
def simp(l,eps=1.0):
    if len(l)<3: return l
    A,B=np.array(l[0]),np.array(l[-1]); d=B-A; n=np.hypot(*d)+1e-9
    dist=[abs(d[0]*(A[1]-p[1])-d[1]*(A[0]-p[0]))/n for p in l]; i=int(np.argmax(dist))
    if dist[i]>eps: return simp(l[:i+1],eps)[:-1]+simp(l[i:],eps)
    return [l[0],l[-1]]
ROADS=[[c,n,[round(v) for p in simp(l) for v in p]] for c,n,l in roads]
print('roads',len(ROADS),{c:sum(1 for r in ROADS if r[0]==c) for c in ('hwy','road','street')})
# ---- railways (names from the maps' lettering beside each line)
RN={'MCT Nickel Plate Trail':'NKP','MCT Ronald J. Foster Heritage Trail':'IC','Heritage Connector Trail':'IC','rail':'IC','MCT Goshen Trail':'IT','MCT Nature Trail':'IT','MCT Bluff Trail':'BLUFF'}
RAILS=[]
for n,l in json.load(open('rails_keep.json')):
    if plen(l)<400 and n!='rail': continue
    RAILS.append([RN.get(n,'RR'),[round(v) for p in simp(l,1.5) for v in p]])
print('rails',len(RAILS))
# ---- buildings: the map's squares; today's footprint used where one stands on the spot
B=json.load(open('bld_symbols.json'))
cent=[]; 
for b in OSMB:
    p=b[1]; xs=p[0::2]; zs=p[1::2]; cent.append((sum(xs)/len(xs),sum(zs)/len(zs)))
CT=cKDTree(cent)
def area(p):
    xs=p[0::2]; zs=p[1::2]; return abs(sum(xs[i]*zs[i+1]-xs[i+1]*zs[i] for i in range(len(xs)-1)))/2
BLDS=[]; used=set()
for x,z,w,h,t in B:
    if intext(x,z) or at(tint,x,z): continue
    d,i=CT.query((x,z))
    if d<16 and i not in used and 40<area(OSMB[i][1])<(400 if t==0 else 900):
        used.add(i); BLDS.append([1 if t==0 else 3,[round(v,1) for v in OSMB[i][1]]])   # 1 house on today's footprint, 3 outbuilding on today's footprint
    else:
        BLDS.append([0 if t==0 else 2,[round(x,1),round(z,1)]])                          # 0 house / 2 barn or outbuilding where the map puts it
TOWN=[]
for i,(c,b) in enumerate(zip(cent,OSMB)):
    if i in used: continue
    if at(tint,*c) and area(b[1])>25: TOWN.append([round(v,1) for v in b[1]])
print('map buildings',len(BLDS),'(on footprints',sum(1 for b in BLDS if b[0] in (1,3)),') town',len(TOWN))
# ---- cover: woods / built-up tint / ponds on a 10 m grid, as a PNG
X0,Z0=-2650,-7090; D=10; NX,NZ=910,1084
cov=np.zeros((NZ,NX,3),np.uint8)
xs=X0+D*(np.arange(NX)+0.5); zs=Z0+D*(np.arange(NZ)+0.5)
XX,ZZ=np.meshgrid(xs,zs)
lat=LAT0-(ZZ+common.DZ)/KZ; lon=LON0+(XX+common.DX)/KX
PX=((lon-MB['west'])/(MB['east']-MB['west'])*MB['width']).astype(int).clip(0,W-1); PY=((MB['north']-lat)/(MB['north']-MB['south'])*MB['height']).astype(int).clip(0,H-1)
cov[...,0]=woods[PY,PX]*255; cov[...,1]=tint[PY,PX]*255; cov[...,2]=water[PY,PX]*255
bio=io.BytesIO(); Image.fromarray(cov).save(bio,'PNG',optimize=True); b64=base64.b64encode(bio.getvalue()).decode()
print('cover png KB',len(b64)//1024)
J=lambda o: json.dumps(o,separators=(',',':'))
out=open('/Users/scottfraundorf/Desktop/scale_world/glen1941_data.js','w')
out.write('''// glen1941_data.js -- the ground and the map of Glen Carbon and Edwardsville, Illinois, as they stood about 1941.
// Elevations: USGS 3DEP via the AWS Terrain Tiles (terrarium), as in glencarbon_data.js. Metres east (x) and south (z) of 38.7618 N, 90.0093 W.
// The 1941 map is read off USGS topographic maps (public domain): Edwardsville 7.5' 1950 (air photos 1945), Wood River 1948,
// Collinsville 1937 (roads 1936) and Monks Mound 1935, by the scripts in glen1941_src/. The main highways are traced from the maps' red
// road fill; other roads are today's OpenStreetMap roads (OpenStreetMap contributors, ODbL) kept only where the maps show a road under
// them; railways are today's railways and the trails on old railway beds, kept where the maps show track; buildings are the maps'
// building squares (solid = dwelling, open = barn or other building), drawn on today's footprint where an OSM building (ODbL) stands on
// the spot; town buildings inside the maps' built-up tint are today's OSM footprints there.
''')
out.write('const DEM14 = '+DEM14+';\nconst DEM11 = '+DEM11+';\n')
CUTS=[[round(v) for v in r[3]] for r in OSM['R'] if r[0]==0]
out.write('const G41_CUTS = '+J(CUTS)+';   // the interstates (1960s): their cuts and embankments are smoothed out of the ground\n')
out.write('const G41_ROADS = '+J(ROADS)+';\n')
out.write('const G41_RAILS = '+J(RAILS)+';\n')
out.write('const G41_BLDS = '+J(BLDS)+';\n')
out.write('const G41_TOWN = '+J(TOWN)+';\n')
out.write('const G41_COVER = { x0: %d, z0: %d, d: %d, w: %d, h: %d, png: "data:image/png;base64,%s" };\n'%(X0,Z0,D,NX,NZ,b64))
out.close()
import os; print('data KB',os.path.getsize('/Users/scottfraundorf/Desktop/scale_world/glen1941_data.js')//1024)
