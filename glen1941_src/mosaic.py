# mosaic.py -- the USGS sheets nearest 1941, reprojected (NAD27 polyconic -> plate carree lat/lon) and joined into one image at 2.5 m a pixel:
# Edwardsville 1950 and Wood River 1948 north of 38.75 N, Collinsville 1937 and Monks Mound 1935 south of it. Sheets: USGS Historical Topographic Map Collection.
import sys
import numpy as np, json
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
M='/tmp/research/glen1940/maps/'
def poly(lat,lon,lon0,a=6378206.4,invf=294.9786982139006):
    f=1/invf; e2=2*f-f*f; e4=e2*e2; e6=e4*e2
    p=np.radians(lat)
    Mm=a*((1-e2/4-3*e4/64-5*e6/256)*p-(3*e2/8+3*e4/32+45*e6/1024)*np.sin(2*p)+(15*e4/256+45*e6/1024)*np.sin(4*p)-(35*e6/3072)*np.sin(6*p))
    N=a/np.sqrt(1-e2*np.sin(p)**2); E=np.radians(lon-lon0)*np.sin(p)
    return N/np.tan(p)*np.sin(E), Mm+N/np.tan(p)*(1-np.cos(E))
def mosaic(sources,S,N,W,E,res_m,out):
    H=int((N-S)*111000/res_m); Wd=int((E-W)*111000*np.cos(np.radians((S+N)/2))/res_m)
    lats=np.linspace(N,S,H)[:,None]*np.ones((1,Wd)); lons=np.ones((H,1))*np.linspace(W,E,Wd)[None,:]
    outa=np.full((H,Wd,3),255,np.uint8); done=np.zeros((H,Wd),bool)
    for fn,(s,n,w,e) in sources:
        im=Image.open(M+fn); t=im.tag_v2; rx,ry,_=t[33550]; X0,Y0=t[33922][3],t[33922][4]; lon0=t[34736][1]
        arr=np.asarray(im.convert('RGB'))
        m=(~done)&(lats>=s)&(lats<=n)&(lons>=w)&(lons<=e)
        x,y=poly(lats[m],lons[m],lon0); c=((x-X0)/rx).astype(int); r=((Y0-y)/ry).astype(int)
        ok=(c>=0)&(c<arr.shape[1])&(r>=0)&(r<arr.shape[0])
        idx=np.where(m); ii=idx[0][ok]; jj=idx[1][ok]
        outa[ii,jj]=arr[r[ok],c[ok]]; done[ii,jj]=True
        print(fn,ok.sum())
    Image.fromarray(outa).save(out,quality=90); print(out,Wd,H)
    json.dump({'south':S,'north':N,'west':W,'east':E,'width':Wd,'height':H,'crs':'EPSG:4267 (NAD27) lat/lon, plate carree; rows linear in latitude, columns linear in longitude','sources':[s[0] for s in sources]},open(out.rsplit('.',1)[0]+'.json','w'),indent=1)
S,N,W,E=38.728,38.826,-90.040,-89.935   # to 38.826 N: all of downtown Edwardsville
pre=[('IL_Collinsville_307321_1937_24000_geo.tif',(38.625,38.75,-90.0,-89.875)),
     ('IL_Monks_Mound_308221_1935_24000_geo.tif',(38.625,38.75,-90.125,-90.0)),
     ('IL_Edwardsville_309426_1932_62500_geo.tif',(38.75,39.0,-90.0,-89.75)),
     ('IL_Alton_309200_1934_62500_geo.tif',(38.75,39.0,-90.25,-90.0))]
post=[('IL_Edwardsville_307475_1950_24000_geo.tif',(38.75,38.875,-90.0,-89.875)),
     ('IL_Wood_River_309105_1948_24000_geo.tif',(38.75,38.875,-90.125,-90.0)),
     ('IL_Collinsville_307321_1937_24000_geo.tif',(38.625,38.75,-90.0,-89.875)),
     ('IL_Monks_Mound_308221_1935_24000_geo.tif',(38.625,38.75,-90.125,-90.0))]
mosaic(post,S,N,W,E,2.5,'/tmp/research/glen1940/maps/mosaic_B_1945-48N_1932-37S_topos_NAD27.jpg')
