# today's map: the Route 157 program's extract (glencarbon_data.js, which stops about 7 km from its start) and, beyond that, the Edwardsville
# program's extract (edwardsville_data.js), both OpenStreetMap; all in metres east and south of 38.7618 N, 90.0093 W
import json, math
from common import toXZ
SW='/Users/scottfraundorf/Desktop/scale_world/'
def get(src,n):
    i=src.find('const '+n+' = ')+len('const '+n+' = '); j=src.find(';\n',i); return json.loads(src[i:j])
g=open(SW+'glencarbon_data.js').read(); e=open(SW+'edwardsville_data.js').read()
GR=get(g,'OSM_ROADS'); GB=get(g,'OSM_BLDS'); ER=get(e,'OSM_ROADS'); EB=get(e,'OSM_BLDS')
LAT1,LON1=38.8114,-89.9532; KX1=math.cos(math.radians(LAT1))*111320; KZ=110574
def conv(p):
    o=[]
    for i in range(0,len(p),2):
        lat=LAT1-p[i+1]/KZ; lon=LON1+p[i]/KX1; x,z=toXZ(lat,lon); o+= [round(x,1),round(z,1)]
    return o
mid=lambda p: (sum(p[0::2])/len(p[0::2]), sum(p[1::2])/len(p[1::2]))
R=[r for r in GR]; B=[b for b in GB]; nr=nb=0
for r in ER:
    p=conv(r[3]); m=mid(p)
    if math.hypot(*m)>6900: R.append([r[0],0,r[1],p]); nr+=1
for b in EB:
    p=conv(b[4]); m=mid(p)
    if math.hypot(*m)>6950: B.append([b[0],p]); nb+=1
json.dump({'R':R,'B':B},open('/tmp/research/glen1940/geo/osm_all.json','w'))
print('roads',len(R),'(+%d)'%nr,'buildings',len(B),'(+%d)'%nb)
