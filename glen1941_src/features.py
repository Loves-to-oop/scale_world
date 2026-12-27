# from the period maps: building symbols (small solid black squares), the built-up tint, woods (green) and ponds (blue)
from common import *
import common
from scipy import ndimage
from PIL import ImageDraw
a=img().astype(int); R,G,B=a[...,0],a[...,1],a[...,2]; H,W=R.shape
S=lambda m,k: ndimage.uniform_filter(m.astype(float),k)
tint=S((R>225)&(R-G>18)&(R-G<70)&(G>150),15)>0.45
tint=ndimage.binary_opening(tint,iterations=3)
tint=ndimage.binary_closing(tint,structure=np.ones((3,3)),iterations=6)   # the streets printed across the tint are town too
tint=ndimage.binary_fill_holes(tint)   # squares, parks and yards inside the town
woods=S((G>R-25)&(G-B>70)&(G>170),9)>0.5
woods=ndimage.binary_opening(woods,iterations=2)
water=S((B>R+15)&(B>150)&(G>B-40),5)>0.55
water=ndimage.binary_opening(water,iterations=1)
ink=((R+G+B)<330)&((R-G)<55)
core=(R+G+B)<215
SUM=R+G+B
holes=ndimage.binary_fill_holes(ink)&~ink; hl,hn=ndimage.label(holes); ha=ndimage.sum(holes,hl,range(1,hn+1))
small=np.isin(hl,1+np.nonzero(ha<45)[0])&holes
solid=ndimage.binary_opening(ink|small,structure=np.ones((3,3)))   # thin lines (road casings, contours, lettering hairlines) go
lab,n=ndimage.label(solid)
objs=ndimage.find_objects(lab)
areas=ndimage.sum(solid,lab,range(1,n+1))
blds=[]
for i,sl in enumerate(objs):
    A=areas[i]
    h=sl[0].stop-sl[0].start; w=sl[1].stop-sl[1].start
    if A<9 or max(h,w)>11 or min(h,w)<3: continue
    if not (0.6<h/w<1.65): continue
    if A/(h*w)<0.8: continue
    if not core[sl][lab[sl]==i+1].any(): continue
    y0,y1,x0,x1=sl[0].start,sl[0].stop,sl[1].start,sl[1].stop
    if y0<3 or x0<3 or y1>H-3 or x1>W-3: continue
    m=lab[sl]==i+1
    if SUM[y0:y1,x0:x1][m].mean()>230: continue          # a solid dark square, not a smudge of lines
    ring=SUM[y0-3:y1+3,x0-3:x1+3].copy(); ring[2:-2,2:-2]=9999
    rv=ring[ring<9999]
    if (rv>540).mean()<0.6: continue                       # standing alone on the paper (lines run on through a junction)
    cy,cx=ndimage.center_of_mass(lab[sl]==i+1); blds.append((sl[1].start+cx,sl[0].start+cy,w,h))
# hollow squares (barns and other outbuildings)
hobj=ndimage.find_objects(hl)
for k,sl in enumerate(hobj):
    if sl is None or not (2<=ha[k]<=30): continue
    y0,y1,x0,x1=sl[0].start-1,sl[0].stop+1,sl[1].start-1,sl[1].stop+1
    if y0<4 or x0<4 or y1>H-4 or x1>W-4: continue
    h=y1-y0; w=x1-x0
    if not (4<=h<=10 and 4<=w<=10 and 0.65<h/w<1.55): continue
    box=ink[y0:y1,x0:x1]|(hl[y0:y1,x0:x1]==k+1)
    if box.mean()<0.8: continue                          # the outline closes round the hole: a drawn square, not a letter
    ring=SUM[y0-3:y1+3,x0-3:x1+3].copy(); ring[2:-2,2:-2]=9999; rv=ring[ring<9999]
    if (rv>540).mean()<0.6: continue
    blds.append((x0+w/2,y0+h/2,w,h,1))
blds=[b if len(b)==5 else b+(0,) for b in blds]
# letters: a square with two or more letter-sized marks beside it on the same line is part of a word
rl,rn=ndimage.label(ink); ro=ndimage.find_objects(rl)
cent=[((o[1].start+o[1].stop)/2,(o[0].start+o[0].stop)/2,o[0].stop-o[0].start,o[1].stop-o[1].start) for o in ro]
from scipy.spatial import cKDTree
CT=cKDTree([(c[0],c[1]) for c in cent]); BT=cKDTree([(b[0],b[1]) for b in blds])
keep=[]
for b in blds:
    n=0
    for j in CT.query_ball_point((b[0],b[1]),16):
        cx,cy,hh,ww=cent[j]
        if abs(cy-b[1])<5 and abs(cx-b[0])>3 and 5<=hh<=16 and ww<=14:
            if not BT.query_ball_point((cx,cy),2.5): n+=1
    if n<2: keep.append(b)
print('letters dropped',len(blds)-len(keep)); blds=keep
print(len(blds),'building symbols')
def unpx(X,Y):
    lon=MB['west']+X/MB['width']*(MB['east']-MB['west']); lat=MB['north']-Y/MB['height']*(MB['north']-MB['south'])
    x,z=toXZ(lat,lon); return round(x-common.DX,1), round(z-common.DZ,1)
json.dump([unpx(x,y)+(w,h,t) for x,y,w,h,t in blds],open('bld_symbols.json','w'))
np.save('tint.npy',tint); np.save('woods.npy',woods); np.save('water.npy',water)
print('tint',tint.mean(),'woods',woods.mean(),'water',water.mean())
im=Image.open('/tmp/research/glen1940/maps/mosaic_B_1945-48N_1932-37S_topos_NAD27.jpg').convert('RGB')
ov=np.asarray(im).copy()
ov[tint]=(ov[tint]*0.5+np.array([255,0,0])*0.5).astype(np.uint8)
ov[woods]=(ov[woods]*0.5+np.array([0,120,0])*0.5).astype(np.uint8)
ov[water]=(ov[water]*0.4+np.array([0,0,255])*0.6).astype(np.uint8)
im=Image.fromarray(ov); d=ImageDraw.Draw(im)
for x,y,w,h,t in blds: d.rectangle([x-5,y-5,x+5,y+5],outline=(0,200,255) if t else (255,0,255),width=2)
im.save('feat_ov.jpg',quality=88)
im.crop((1100,2400,2200,3200)).save('feat_glen.jpg',quality=90)
im.crop((2300,0,3634,900)).save('feat_edw.jpg',quality=90)
