# keep today's roads where the topo shows a road; bridge short gaps (lettering, junctions, the seam between map sheets)
from common import *
from PIL import ImageDraw
S=json.load(open('road_samples.json'))
kept=[]; dropped=[]
def runs(mask):
    i=0; R=[]
    while i<len(mask):
        j=i
        while j<len(mask) and mask[j]==mask[i]: j+=1
        R.append([i,j,bool(mask[i])]); i=j
    return R
for rank,name,ss in S:
    v=[s[2] for s in ss]
    if all(a is None for a in v): continue
    f=np.array([0 if a is None else (1 if a else 0) for a in v],float)
    k=10; sm=np.convolve(f,np.ones(2*k+1)/(2*k+1),'same')
    keep=sm>0.35
    if keep.mean()>0.6 and rank<6: keep[:]=True
    R=runs(keep)
    for q in range(1,len(R)-1):   # short gaps between kept runs
        if not R[q][2] and (R[q][1]-R[q][0])*5<200 and R[q-1][2] and R[q+1][2]: keep[R[q][0]:R[q][1]]=True
    for i,j,on in runs(keep):
        seg=[(s[0],s[1]) for s in ss[max(0,i-1):min(len(ss),j+1)]]
        L=sum(math.hypot(seg[q+1][0]-seg[q][0],seg[q+1][1]-seg[q][1]) for q in range(len(seg)-1))
        ok=on and L>(80 if rank<6 else 300)
        (kept if ok else dropped).append([rank,name,seg])
json.dump({'kept':kept,'dropped':dropped},open('road_keep.json','w'))
print(len(kept),len(dropped))
im=Image.open('/tmp/research/glen1940/maps/mosaic_B_1945-48N_1932-37S_topos_NAD27.jpg').convert('RGB')
d=ImageDraw.Draw(im,'RGBA')
for col,L in (((255,0,180,90),dropped),((0,140,255,170),kept)):
    for r in L: d.line([px(x,z) for x,z in r[2]],fill=col,width=3)
im.save('ov_roads_full.jpg',quality=88)
im=Image.new('RGB',(MB['width']//2,MB['height']//2),'white'); d=ImageDraw.Draw(im)
cols={0:'red',1:'red',2:'orange',3:'green',4:'blue',5:'black',6:'gray',7:'purple'}
for r in kept: d.line([(px(x,z)[0]/2,px(x,z)[1]/2) for x,z in r[2]],fill=cols[r[0]],width=2)
im.save('kept_only.jpg')
