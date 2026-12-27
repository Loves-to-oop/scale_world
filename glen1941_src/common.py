# shared: the mosaic, the glencarbon frame, ink masks
import json, math, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
LAT0, LON0 = 38.7618, -90.0093
KX = math.cos(math.radians(LAT0))*111320; KZ = 110574
def toLL(x,z): return LAT0 - z/KZ, LON0 + x/KX
def toXZ(lat,lon): return (lon-LON0)*KX, -(lat-LAT0)*KZ
MB = json.load(open('/tmp/research/glen1940/maps/mosaic_B_1945-48N_1932-37S_topos_NAD27.json'))
IMG = None
def img():
    global IMG
    if IMG is None: IMG = np.asarray(Image.open('/tmp/research/glen1940/maps/mosaic_B_1945-48N_1932-37S_topos_NAD27.jpg').convert('RGB')).astype(np.int16)
    return IMG
DX, DZ = 10.0, -6.0   # registration shift (metres, added to OSM x,z before lookup), from calib: best fit of the major roads
def px(x,z):
    lat,lon = toLL(x+DX, z+DZ)
    return (lon-MB['west'])/(MB['east']-MB['west'])*MB['width'], (MB['north']-lat)/(MB['north']-MB['south'])*MB['height']
def masks():
    a = img(); R,G,B = a[...,0],a[...,1],a[...,2]
    ink = (R+G+B) < 300
    red = (R > 170) & (G < 140) & (B < 130) & (R-G > 70)
    return ink, red
OSM = json.load(open('/tmp/research/glen1940/geo/osm_all.json'))   # osm_merge.py
