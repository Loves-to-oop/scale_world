# which of today's roads the 1937-48 topo maps show: per 5 m sample, look across the road for the map's road symbol
from common import *
from scipy import ndimage
ink,red=masks(); H,W=ink.shape
def present(x,z,nx,nz):
    """road symbol across (x,z), normal (nx,nz) in metres"""
    prof=[]
    for o in range(-9,10):
        X,Y=px(x+nx*o*2.5, z+nz*o*2.5); X=int(round(X)); Y=int(round(Y))
        if X<0 or Y<0 or X>=W or Y>=H: return None
        prof.append((ink[Y,X],red[Y,X]))
    if any(prof[i][1] for i in range(5,14)): return 2
    for i in range(3,16):
        if prof[i][0]:
            for g in range(2,8):
                if i+g<19 and prof[i+g][0] and not all(prof[k][0] for k in range(i,i+g+1)): return 1
    return 0
out=[]
for r in OSM['R']:
    rank,_,name,p=r
    P=[(p[i],p[i+1]) for i in range(0,len(p),2)]
    S=[]
    for i in range(len(P)-1):
        (ax,az),(bx,bz)=P[i],P[i+1]; L=math.hypot(bx-ax,bz-az)
        if L<0.5: continue
        nx,nz=-(bz-az)/L,(bx-ax)/L; n=max(1,int(L/5))
        for k in range(n):
            x,z=ax+(bx-ax)*k/n, az+(bz-az)*k/n
            S.append((x,z,present(x,z,nx,nz)))
    S.append((P[-1][0],P[-1][1],S[-1][2] if S else None))
    out.append([rank,name,S])
json.dump(out,open('road_samples.json','w'))
print(len(out))
