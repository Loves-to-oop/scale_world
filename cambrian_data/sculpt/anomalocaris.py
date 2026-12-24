# Anomalocaris, built in Blender from its description (Daley & Edgecombe 2014, J Paleontol; Daley & Bergström 2012 (oral cone); Paterson et al.
# 2011, 2020 (A. daleyae's eyes); Daley et al. 2013 (A. daleyae's appendages)): a head with a large oval dorsal (H) plate and paired side (P)
# plates, stalked eyes, a triradial mouth cone of 3 large and many small plates underneath; 3 reduced neck flaps; 13 trunk segments with broad,
# overlapping, triangular swimming flaps bearing rows of setal blades; a tail fan of 3 pairs of blades, held up; frontal appendages of 14
# podomeres, each distal one with a pair of spines alternating long and short (with small auxiliary spines), and curved dorsal spines toward
# the tip. Variant 'daleyae' (Emu Bay): very large pear-shaped eyes, a more robust arm with long sickle-shaped dorsal spines.
# Run: VARIANT=canadensis|daleyae Blender -b --factory-startup --python anomalocaris.py
import sys, os, math; sys.path.insert(0, os.path.dirname(__file__))
from sculpt_lib import *
from mathutils import Vector
V = os.environ.get("VARIANT", "canadensis"); DAL = V == "daleyae"
reset()

def hw(z):
    pts = [(0.52, 0.04), (0.49, 0.078), (0.44, 0.098), (0.40, 0.09), (0.36, 0.1), (0.2, 0.122), (0.0, 0.116), (-0.2, 0.096), (-0.35, 0.07), (-0.45, 0.045), (-0.5, 0.02)]
    for (z0, w0), (z1, w1) in zip(pts, pts[1:]):
        if z1 <= z <= z0: return w0 + (w1 - w0) * (z0 - z) / (z0 - z1)
    return 0.02
SEG = [0.38 - k * 0.025 for k in range(4)] + [0.305 - k * 0.057 for k in range(1, 14)]
def band(z): return min(abs(z - s) for s in SEG)

st = []; z = 0.52
while z > -0.505:
    w = hw(z) * (1 - 0.07 * math.exp(-(band(z) / 0.008) ** 2)) if z < 0.385 else hw(z)
    st.append((z, w, w * 0.6, w * 0.5, 0.0)); z -= 0.01
body(st, m=16, e=0.85, name="body", tone=0, shade=lambda c: 0.6 + 0.4 * (1 - math.exp(-(band(c.z) / 0.009) ** 2)) if c.z < 0.385 else 1.0, subd=1)
# the head: the oval H plate over the front, the P plates at the sides, the mouth cone beneath
ellipsoid(Vector((0, 0.052, 0.465)), 0.075, 0.018, 0.062, name="H", tone=0, shade=lambda c: 0.95, subd=1)
for s in (-1, 1): ellipsoid(Vector((s * 0.085, -0.005, 0.445)), 0.018, 0.04, 0.05, name="P", tone=0, shade=lambda c: 0.85, subd=1)
for k in range(12):   # the triradial oral cone: 3 large plates, 9 smaller, round the mouth
    a = k / 12 * 2 * math.pi; big = k % 4 == 0; r = 0.034
    ellipsoid(Vector((math.cos(a) * r, -0.058, 0.44 + math.sin(a) * r)), 0.016 if big else 0.01, 0.006, 0.02 if big else 0.012, name="oral", tone=5, subd=0)
# stalked eyes: big; in A. daleyae huge and pear-shaped (over 16,000 lenses)
for s in (-1, 1):
    a, b = Vector((s * 0.06, 0.04, 0.415)), Vector((s * 0.115, 0.075, 0.4))
    tube([a.lerp(b, i / 4) for i in range(5)], [0.012, 0.011, 0.011, 0.012, 0.013], m=8, name="stalk", tone=3, subd=1)
    if DAL: ellipsoid(b + Vector((s * 0.02, 0.006, 0.0)), 0.04, 0.036, 0.058, name="eye", tone=2, subd=1)
    else: ellipsoid(b + Vector((s * 0.016, 0.005, 0.0)), 0.032, 0.03, 0.04, name="eye", tone=2, subd=1)

# flaps: 3 small neck pairs, then 13 broad triangular trunk pairs, overlapping, with dark rows of setal blades near the base
def flap(zc, s, length, chord, sweep, droop=-0.42, veins=6, setal=True):
    base = Vector((s * hw(zc) * 0.85, -0.006, zc)); axis = Vector((s * math.cos(sweep) * math.cos(droop), math.sin(droop), -math.sin(sweep) * math.cos(droop))).normalized()
    side = Vector((-math.sin(sweep), 0, -s * math.cos(sweep))).normalized()
    wf = lambda u: chord * (1 - 0.5 * u) * (math.sqrt(max(0.0, 1 - ((u - 0.8) / 0.2) ** 2)) if u > 0.8 else 1.0)
    def shade(c):
        u = (c - base).dot(axis) / length; v = (c - base).dot(side) / chord
        return (0.8 + 0.2 * abs(math.cos(veins * math.pi * v))) * (0.7 if setal and u < 0.35 and abs(math.sin(u * 60)) > 0.6 else 1.0)
    blade(base, axis, side, length, wf, 0.007, n=12, k=6, name="flap", tone=0, shade=shade, subd=1)
for zc in (0.365, 0.34, 0.315):
    for s in (-1, 1): flap(zc, s, 0.06, 0.04, 0.35, setal=False)
for k in range(13):
    t = k / 12; zc = 0.305 - (k + 0.5) * 0.057
    prof = 0.8 + 0.2 * min(1, t / 0.2) if t < 0.2 else 1 - 0.55 * (t - 0.2) / 0.8
    for s in (-1, 1): flap(zc, s, 0.22 * prof, 0.105 * (1 - 0.3 * t), 0.4 + 0.5 * t)
# the tail fan: three pairs of lanceolate blades, fanned and held up
for j, spread in enumerate((0.3, 0.62, 0.95)):
    for s in (-1, 1):
        base = Vector((s * 0.012, 0.01, -0.47)); axis = Vector((s * math.sin(spread) * 0.55, 0.75, -math.cos(spread))).normalized(); side = Vector((0, 1, 0)).cross(axis).normalized()
        blade(base, axis, side, 0.17 - 0.02 * j, lambda u: 0.05 * math.sin(math.pi * min(1, u * 0.95 + 0.05)) ** 0.6, 0.006, n=10, k=5, name="fan", tone=0, shade=lambda c: 0.9, subd=1)

# the frontal appendages: 14 podomeres, held forward and curling down and back toward the tip
TH = 1.15 if DAL else 1.0
for s in (-1, 1):
    pts = [Vector((s * 0.04, -0.01, 0.5))]
    for i in range(14):
        step = 0.046 * (1 - 0.3 * i / 14); a = 0.05 + 2.5 * (i / 13) ** 2.4   # long arms arcing down and curling back toward the tip
        pts.append(pts[-1] + Vector((s * step * (0.1 - 0.25 * i / 14), -math.sin(a) * step, math.cos(a) * step)))
    for i in range(14):
        p0, p1 = pts[i], pts[i + 1]; r = TH * (0.036 if i == 0 else 0.031 - 0.018 * (i - 1) / 12)
        tube([p0.lerp(p1, f) for f in (0, 0.2, 0.5, 0.8, 1.0)], [r * 0.88, r * 0.98, r, r * 0.98, r * 0.88], m=9, name="pod", tone=3, shade=lambda c, p0=p0, p1=p1: 0.72 + 0.28 * math.sin(math.pi * max(0, min(1, (c - p0).dot((p1 - p0).normalized()) / (p1 - p0).length))), subd=1)
    for i in range(1, 13):   # a pair of spines on each podomere, alternating long and short, angled forward, with small auxiliary spines
        q = pts[i].lerp(pts[i + 1], 0.5); d = (pts[i + 1] - pts[i]).normalized(); inner = Vector((0, -d.z, d.y)).normalized(); r = TH * (0.031 - 0.018 * (i - 1) / 12)
        L = (0.085 if i % 2 else 0.04) * (1 - 0.45 * (i - 1) / 12) * TH
        for o in (-1, 1):
            b0 = q + Vector((o * r * 0.55, 0, 0)); tip = b0 + (inner * 0.85 + d * 0.45 + Vector((o * 0.12, 0, 0))).normalized() * L
            spike(b0, tip, r * 0.32, name="endite", tone=4, subd=0)
            if i % 2:
                for f in (0.4, 0.7): c0 = b0.lerp(tip, f); spike(c0, c0 + d * L * 0.18, r * 0.1, name="aux", tone=4, subd=0)
    for i in range(9, 14):   # curved dorsal spines toward the tip (long and sickle-shaped in A. daleyae)
        q = pts[i].lerp(pts[i + 1], 0.5); d = (pts[i + 1] - pts[i]).normalized(); up = Vector((0, d.z, -d.y)).normalized(); L = (0.05 if DAL else 0.028) * (1 - 0.2 * (i - 9) / 4)
        m = q + (up * 0.8 + d * 0.3).normalized() * L * 0.55; tube([q, m, m + (up * 0.3 + d * 0.9).normalized() * L * 0.5], [0.007 * TH, 0.004, 0.0008], m=5, name="dsp", tone=4, subd=0)
    spike(pts[14], pts[14] + (pts[14] - pts[13]).normalized() * (0.05 if DAL else 0.035), 0.008 * TH, name="term", tone=4, subd=0)   # the terminal spine

finish(os.path.join(os.path.dirname(__file__), "anomalocaris_%s.json" % V), target_tris=8500)
