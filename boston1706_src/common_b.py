# the Boston frame: metres east (x) and south (z) of the Old South Meeting House (42.35717 N, 71.05840 W)
import json, math
LAT0, LON0 = 42.35717, -71.05840
KX = math.cos(math.radians(LAT0)) * 111320; KZ = 111132
def toXZ(lat, lon): return (lon - LON0) * KX, -(lat - LAT0) * KZ
def toLL(x, z): return LAT0 - z / KZ, LON0 + x / KX
G = '/tmp/research/boston1706/town/gis/'
BJGW = [float(v) for v in open(G + 'bonner1722_NYPL_affine_EPSG4326.jgw').read().split()]
def bpx(lat, lon):   # pixel in the warped Bonner (affine, north up)
    a, _, _, e, c, f = BJGW; return (lon - c) / a, (lat - f) / e
