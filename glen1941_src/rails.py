# railways the period maps show: candidates are today's railways and the trails laid on old railway beds (OSM);
# kept where the map has a single line (the rail symbol, with its cross-ticks) under them
from common import *
import re
from scipy import ndimage
a=img().astype(int); SUM=a.sum(2); R,G=a[...,0],a[...,1]
ink=(SUM<360)&((R-G)<60); H,W=ink.shape
src=open('/Users/scottfraundorf/Desktop/scale_world/glencarbon_data.js').read()
i=src.find('const OSM_RAILS = ')+len('const OSM_RAILS = '); j=src.find(';\n',i); RAILS=json.loads(src[i:j])
cands=[('rail',p) for p in RAILS]+[(r[2],r[3]) for r in OSM['R'] if r[0]==6]
def present(x,z,nx,nz):
    for o in range(-4,5):
        X,Y=px(x+nx*o*2.5,z+nz*o*2.5); X=int(round(X)); Y=int(round(Y))
        if X<0 or Y<0 or X>=W or Y>=H: return None
        if ink[Y,X]: return 1
    return 0
out=[]
for name,p in cands:
    P=[(p[i],p[i+1]) for i in range(0,len(p),2)]; S=[]
    for q in range(len(P)-1):
        (ax,az),(bx,bz)=P[q],P[q+1]; L=math.hypot(bx-ax,bz-az)
        if L<0.5: continue
        nx,nz=-(bz-az)/L,(bx-ax)/L; n=max(1,int(L/5))
        for k in range(n):
            x,z=ax+(bx-ax)*k/n,az+(bz-az)*k/n; S.append((x,z,present(x,z,nx,nz)))
    if not S: continue
    f=np.array([0 if s[2] is None else s[2] for s in S],float)
    if all(s[2] is None for s in S): continue
    sm=np.convolve(f,np.ones(31)/31,'same'); keep=sm>0.7
    i=0
    while i<len(S):
        j=i
        while j<len(S) and keep[j]==keep[i]: j+=1
        if keep[i] and (j-i)*5>150: out.append([name,[(round(s[0],1),round(s[1],1)) for s in S[i:j]]])
        i=j
json.dump(out,open('rails_keep.json','w'))
from PIL import ImageDraw
im=Image.open('/tmp/research/glen1940/maps/mosaic_B_1945-48N_1932-37S_topos_NAD27.jpg').convert('RGB'); d=ImageDraw.Draw(im)
for n,l in out: d.line([px(x,z) for x,z in l],fill=(0,220,90),width=5)
im.resize((W//2,H//2)).save('rails_ov.jpg',quality=85)
print(len(out),[n for n,l in out])
