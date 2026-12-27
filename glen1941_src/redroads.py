# the period maps' red-filled roads (the main highways), vectorised: red fill -> skeleton -> polylines in metres
from common import *
import common
from scipy import ndimage
from skimage.morphology import skeletonize, remove_small_objects
from PIL import ImageDraw
a=img().astype(int); R,G,B=a[...,0],a[...,1],a[...,2]
red=(R>140)&(G<0.52*R)&(B<0.52*R)
red=ndimage.binary_closing(red,structure=np.ones((5,5)))
red=remove_small_objects(red,250)
sk=skeletonize(red)
H,W=sk.shape
nb=ndimage.convolve(sk.astype(int),np.ones((3,3),int),mode='constant')-1
nb[~sk]=0
# trace: start from endpoints and junctions
ys,xs=np.nonzero(sk); S=set(zip(ys.tolist(),xs.tolist()))
def nbrs(p):
    y,x=p; return [(y+dy,x+dx) for dy in (-1,0,1) for dx in (-1,0,1) if (dy or dx) and (y+dy,x+dx) in S]
nodes={p for p in S if len(nbrs(p))!=2}
seen=set(); lines=[]
def walk(a,b):
    L=[a,b]; prev,cur=a,b
    while cur not in nodes:
        nx=[q for q in nbrs(cur) if q!=prev and q not in L[-3:]]
        if not nx: break
        prev,cur=cur,nx[0]; L.append(cur)
    return L
for n in nodes:
    for b in nbrs(n):
        e=(n,b)
        if e in seen: continue
        L=walk(n,b); seen.add((L[-1],L[-2])); seen.add(e)
        for i in range(len(L)-1): seen.add((L[i],L[i+1])); seen.add((L[i+1],L[i]))
        if len(L)>12: lines.append(L)
# loops without nodes are ignored (none expected for roads)
def rdp(P,eps):
    if len(P)<3: return P
    A,Bp=np.array(P[0],float),np.array(P[-1],float); d=Bp-A; n=np.hypot(*d)+1e-9
    dist=[abs(d[0]*(A[1]-p[1])-d[1]*(A[0]-p[0]))/n for p in P]
    i=int(np.argmax(dist))
    if dist[i]>eps: return rdp(P[:i+1],eps)[:-1]+rdp(P[i:],eps)
    return [P[0],P[-1]]
def unpx(X,Y):
    lon=MB['west']+X/MB['width']*(MB['east']-MB['west']); lat=MB['north']-Y/MB['height']*(MB['north']-MB['south'])
    x,z=toXZ(lat,lon); return round(x-common.DX,1), round(z-common.DZ,1)
# the survey's section lines are printed in thin red too: a road's red fill is 3 px or more across, a section line 1 or 2
raw=(R>140)&(G<0.52*R)&(B<0.52*R)
def width(L):
    ws=[]
    for k in range(5,len(L)-5,6):
        (y0,x0),(y1,x1)=L[k-4],L[k+4]; dy,dx=y1-y0,x1-x0; n=math.hypot(dx,dy) or 1; ny,nx=dx/n,-dy/n; y,x=L[k]
        ws.append(sum(1 for o in range(-4,5) if 0<=int(round(y+ny*o))<H and 0<=int(round(x+nx*o))<W and raw[int(round(y+ny*o)),int(round(x+nx*o))]))
    return np.median(ws) if ws else 9
lines=[L for L in lines if width(L)>=2.5]
out=[]
for L in lines:
    P=rdp([(x,y) for y,x in L],1.2)
    out.append([unpx(x,y) for x,y in P])
tot=sum(sum(math.hypot(l[i+1][0]-l[i][0],l[i+1][1]-l[i][1]) for i in range(len(l)-1)) for l in out)
print(len(out),'lines',int(tot),'m')
json.dump(out,open('red_lines.json','w'))
im=Image.open('/tmp/research/glen1940/maps/mosaic_B_1945-48N_1932-37S_topos_NAD27.jpg').convert('RGB'); d=ImageDraw.Draw(im)
for l in out: d.line([px(x,z) for x,z in l],fill=(0,200,255),width=3)
im.resize((W//2,H//2)).save('red_ov.jpg',quality=88)
