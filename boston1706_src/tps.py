# thin-plate spline between Bonner pixels and the Boston frame (metres), both ways, from gcps.json
import json, numpy as np, sys; sys.path.insert(0, '/tmp/research/boston1706/build')
from common_b import *
from scipy.interpolate import RBFInterpolator
J = json.load(open('/tmp/research/boston1706/build/modern_junctions.json')); P = json.load(open('/tmp/research/boston1706/build/gcps.json'))['pts']
B = np.array([[p[0], p[1]] for p in P], float); M = np.array([toXZ(*J[p[2]]) for p in P], float)
# the affine guess for each Bonner pixel, corrected by the spline of the residuals (so far from the points it falls back to the affine)
def aff_px2xz(px):
    a, _, _, e, c, f = BJGW; lon = c + px[:, 0] * a; lat = f + px[:, 1] * e; return np.array([toXZ(la, lo) for la, lo in zip(lat, lon)])
def aff_xz2px(xz): return np.array([bpx(*toLL(x, z)) for x, z in xz])
r1 = RBFInterpolator(B, M - aff_px2xz(B), kernel='thin_plate_spline', smoothing=20.0)
r2 = RBFInterpolator(M, B - aff_xz2px(M), kernel='thin_plate_spline', smoothing=30.0)
def px2xz(px): px = np.atleast_2d(np.asarray(px, float)); return aff_px2xz(px) + r1(px)
def xz2px(xz): xz = np.atleast_2d(np.asarray(xz, float)); return aff_xz2px(xz) + r2(xz)
if __name__ == '__main__':
    res = np.linalg.norm(px2xz(B) - M, axis=1); print('fit residual m', res.round(1))
    print('affine residual m', np.linalg.norm(aff_px2xz(B) - M, axis=1).round(0))
