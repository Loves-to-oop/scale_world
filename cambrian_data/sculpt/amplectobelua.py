# Amplectobelua symbrachiata, built in Blender from its description (Hou, Bergström & Ahlberg 1995; Chen et al. 1994; Cong et al. 2017,
# BMC Evol Biol; Wu, Pates et al. 2024): a small narrow head with a small oval dorsal (H) plate and paired side (P) plates, stalked eyes at
# its back corners; 3 reduced neck segments with small flaps; 11 trunk segments, each with a pair of elongate, straight-edged, veined flaps
# that shrink toward the tail; a pair of long tail furcae (a tail fan is unconfirmed, so none); frontal appendages of 15 podomeres (3 in the
# shaft), the 4th podomere's spine hugely elongated and pointing toward the tip, closing against the hooked distal podomeres like a pincer;
# small dorsal spines on the last podomeres. Body length (head to trunk end) = 1.
import sys, os, math; sys.path.insert(0, os.path.dirname(__file__))
from sculpt_lib import *
from mathutils import Vector
reset()

def hw(z):   # half-width of the body along its length
    pts = [(0.52, 0.03), (0.49, 0.058), (0.44, 0.072), (0.39, 0.066), (0.33, 0.08), (0.2, 0.108), (0.0, 0.112), (-0.2, 0.098), (-0.35, 0.072), (-0.45, 0.04), (-0.5, 0.014)]
    for (z0, w0), (z1, w1) in zip(pts, pts[1:]):
        if z1 <= z <= z0: return w0 + (w1 - w0) * (z0 - z) / (z0 - z1)
    return 0.012
SEG = [0.38 - k * 0.027 for k in range(4)] + [0.30 - k * 0.07 for k in range(1, 12)]   # segment boundaries: 3 neck, 11 trunk
def band(z): return min(abs(z - s) for s in SEG)

# the body: a flattened spindle, gently constricted at each segment boundary, darker in the grooves
st = []
z = 0.52
while z > -0.505:
    w = hw(z) * (1 - 0.06 * math.exp(-(band(z) / 0.008) ** 2)) if z < 0.385 else hw(z)
    st.append((z, w, w * 0.62, w * 0.5, 0.0)); z -= 0.01
body(st, m=16, e=0.85, name="body", tone=0, shade=lambda c: 0.62 + 0.38 * (1 - math.exp(-(band(c.z) / 0.009) ** 2)) if c.z < 0.385 else 1.0, subd=1)
# head plates: the oval dorsal H element and the paired side P elements
ellipsoid(Vector((0, 0.042, 0.452)), 0.05, 0.014, 0.05, name="H", tone=0, shade=lambda c: 0.92, subd=1)
for s in (-1, 1): ellipsoid(Vector((s * 0.064, 0.0, 0.44)), 0.016, 0.034, 0.046, name="P", tone=0, shade=lambda c: 0.88, subd=1)
# stalked eyes at the back corners of the head
for s in (-1, 1):
    a, b = Vector((s * 0.05, 0.03, 0.41)), Vector((s * 0.1, 0.06, 0.385))
    tube([a.lerp(b, i / 4) for i in range(5)], [0.009, 0.008, 0.008, 0.0085, 0.009], m=8, name="stalk", tone=3, subd=1)
    ellipsoid(b + Vector((s * 0.014, 0.004, -0.004)), 0.024, 0.022, 0.03, name="eye", tone=2, subd=1)

# flaps: 3 small neck pairs, then 11 big trunk pairs, straight-edged with rounded tips, veined, swept back more toward the tail, drooping a little
def flap(zc, s, length, chord, sweep, droop=-0.12, veins=7):
    base = Vector((s * hw(zc) * 0.85, -0.004, zc)); axis = Vector((s * math.cos(sweep) * math.cos(droop), math.sin(droop), -math.sin(sweep) * math.cos(droop))).normalized()
    side = Vector((-math.sin(sweep), 0, -s * math.cos(sweep))).normalized()
    wf = lambda u: chord * min(1.0, 0.72 + u * 1.4) * (math.sqrt(max(0.0, 1 - ((u - 0.78) / 0.22) ** 2)) if u > 0.78 else 1.0)
    shade = lambda c: 0.82 + 0.18 * abs(math.cos(veins * math.pi * ((c - base).dot(side) / chord)))   # the veins: darker lines along the flap
    blade(base, axis, side, length, wf, 0.006, n=12, k=6, name="flap", tone=0, shade=shade, subd=1)
for k, zc in enumerate([0.365, 0.338, 0.311]):
    for s in (-1, 1): flap(zc, s, 0.05, 0.026, 0.3, veins=3)
for k in range(11):
    t = k / 10; zc = 0.30 - (k + 0.5) * 0.07
    prof = 0.85 + 0.15 * min(1, t / 0.25) if t < 0.25 else 1 - 0.55 * (t - 0.25) / 0.75
    for s in (-1, 1): flap(zc, s, 0.34 * prof, 0.062 * (1 - 0.25 * t), 0.55 + 0.45 * t, veins=8)   # long, narrow blades, strongly swept back and overlapping

# the tail: a pair of long furcae, splayed and curving slightly up
for s in (-1, 1):
    pts = [Vector((s * 0.012, 0.0, -0.47)), Vector((s * 0.05, 0.008, -0.6)), Vector((s * 0.095, 0.02, -0.74)), Vector((s * 0.13, 0.035, -0.88))]
    tube(pts, [0.011, 0.008, 0.005, 0.0015], m=7, name="furca", tone=4, subd=1)

# the frontal appendages: 15 podomeres, held forward and down, the distal part curling down; spines on the inner lower side
for s in (-1, 1):
    pts = [Vector((s * 0.03, -0.012, 0.49))]; a = -0.1
    for i in range(15):
        step = 0.024 * (1 - 0.3 * i / 15); a = (-0.05 if i < 2 else 0.75 if i < 4 else 0.3 + 0.06 * (i - 4) + 0.06 * max(0, i - 11) ** 2)   # the shaft forward, an elbow bending sharply down, the claw running forward and curling down
        pts.append(pts[-1] + Vector((s * step * (0.16 - 0.2 * i / 15), -math.sin(a) * step, math.cos(a) * step)))
    for i in range(15):   # each podomere a short tube, swelling between constricted joints
        p0, p1 = pts[i], pts[i + 1]; r = (0.03 if i < 3 else 0.027 - 0.014 * (i - 3) / 11)
        sub = [p0.lerp(p1, f) for f in (0, 0.2, 0.5, 0.8, 1.0)]
        tube(sub, [r * 0.9, r * 0.98, r, r * 0.98, r * 0.9], m=9, name="pod", tone=3, shade=lambda c, p0=p0, p1=p1: 0.75 + 0.25 * math.sin(math.pi * max(0, min(1, (c - p0).dot((p1 - p0).normalized()) / (p1 - p0).length))), subd=1)
    for i in range(3, 15):   # the spines (endites)
        q = pts[i].lerp(pts[i + 1], 0.5); d = (pts[i + 1] - pts[i]).normalized(); down = (Vector((0, -d.z, d.y)) + Vector((-s * 0.25, 0, 0))).normalized()   # the claw's inner (concave) side, square to its length
        if i == 3: tip = q + (d * 0.95 + down * 0.3).normalized() * 0.15; r0 = 0.013   # the 4th podomere's huge spine, reaching toward the tip: the pincer
        else: L = (0.05 if i % 2 else 0.034) * (1 - 0.4 * (i - 4) / 11); tip = q + (down * 0.9 + d * 0.3).normalized() * L; r0 = 0.007
        spike(q, tip, r0, name="endite", tone=4, subd=0)
    for i in range(11, 15):   # small dorsal spines near the tip
        q = pts[i].lerp(pts[i + 1], 0.5); d = (pts[i + 1] - pts[i]).normalized(); spike(q, q + (Vector((0, 1, 0)) + d * 0.6).normalized() * 0.014, 0.003, name="dsp", tone=4, subd=0)
    spike(pts[15], pts[15] + (pts[15] - pts[14]).normalized() * 0.02 + Vector((0, -0.012, 0)), 0.006, name="hook", tone=4, subd=0)   # the hooked tip

finish(os.path.join(os.path.dirname(__file__), "amplectobelua.json"), target_tris=7000)
