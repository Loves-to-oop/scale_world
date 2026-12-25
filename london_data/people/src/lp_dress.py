# Dress one MakeHuman body (from lp_body.py) in every garment it may wear in London in 1066 and in 1285; each garment is its own mesh,
# named for the page to switch on per person, near-white textures so the page can dye each one. Usage:
#   Blender -b --python lp_dress.py -- NAME SEX [only,these,garments]
# Evidence for each garment: see the notes beside it and london_data/people/DRESS.md.
import bpy, bmesh, sys, os, math, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lp_lib as lp
from mathutils import Vector
args = sys.argv[sys.argv.index("--") + 1:]; NAME, SEX = args[0], args[1]; ONLY = set(args[2].split(",")) if len(args) > 2 and args[2] else None
OUT = "/tmp/research/london_people/"
lp.setup(OUT + NAME + "_body.blend", {"m": "male", "f": "female", "b": "male", "g": "female"}[SEX])
J, L, P = lp.J, lp.L, lp.P
body = lp.body; lp.collider(body)
notArms = ~lp.mask(lp.ARMS, 0.2); headSel = lp.mask({"Head"}, 0.5)
want = lambda n: ONLY is None or n in ONLY
MADE = {}
def tag(key, objs, fix, mat, **kw):
    """record a garment: key (the name the page switches), how its skin weights are made, its cloth; joined into one mesh at the end"""
    objs = objs if isinstance(objs, (tuple, list)) else (objs,)
    for o in objs:
        o["garment"] = key; o["fix"] = fix; o["mat"] = mat
        for k, v in kw.items(): o[k] = v
    MADE[key] = tuple(objs); return objs

# ---------- upper bodies: a tunic's or gown's body and long sleeves, copied from the body's own surface and hung loose ----------
def upper(name, sleeve_push=0.011, bottom=None, blouse=0.0, neck_gap=0.012, sleeves=True, ruche=0.0, cone=0.36):
    bottom = L["waist"] - 0.16 if bottom is None else bottom
    # the neckline: round, close to the neck (Owen-Crocker p.234), found by position (the shoulders carry neck weights too)
    nk = J["Neck"]; nsel = lp.mask({"Neck", "Neck1"}, 0.6) & (np.abs(P[:, 2] - nk.z) < 0.03)
    nr = float(np.median(np.hypot(P[nsel, 0] - nk.x, P[nsel, 1] - nk.y))) if nsel.any() else 0.055
    def keep(i):
        p = P[i]
        if lp.wsum(i, {"Head"}) > 0.05 or (p[2] > nk.z - 0.03 and math.hypot(p[0] - nk.x, p[1] - nk.y) < nr + neck_gap): return False
        if lp.armt(i) > 1.08 or lp.wsum(i, lp.LEGS) >= 0.3: return False
        if not sleeves and lp.armt(i) > -0.75: return False
        return P[i][2] > bottom
    o = lp.copy_faces(name, keep, lambda i, co: 0.01 if lp.armt(i) < -1 else sleeve_push)
    if ruche:   # the extra length of the sleeve bunched in rings on the forearm (Bayeux Tapestry; Owen-Crocker 2004): finer mesh there, then folds
        bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table()
        fa = lambda v: abs(v.co.x) > 0.08 and -0.15 < lp.armt_pos(o.matrix_world @ v.co) < 1.15 and v.co.z < J["LeftForeArm"].z + 0.04
        edges = [e for e in bm.edges if all(fa(v) for v in e.verts)]
        bmesh.ops.subdivide_edges(bm, edges=edges, cuts=3, use_grid_fill=True); bm.normal_update()
        for v in bm.verts:
            if not fa(v): continue
            t = lp.armt_pos(o.matrix_world @ v.co)
            if 0 < t < 1.05: v.co += v.normal * ruche * (0.5 + 0.5 * math.cos(t * math.pi * 9)) * min(1, t * 4) * min(1, (1.05 - t) * 8)
        bm.to_mesh(o.data); bm.free()
    lp.loosen(o, notArms & ~lp.mask(lp.HEADN, 0.5), cone=cone)
    lp.smooth_clear(o, iters=5, clear=0.009, only=lambda p: lp.armt_pos(p) < -0.6 or abs(p.x) < 0.12)
    if blouse:   # cloth pulled up and bloused over the belt
        for v in o.data.vertices:
            t = (v.co.z - L["waist"]) / 0.1
            if 0 < t < 1 and lp.wsum(lp.nearest_kd().find(v.co)[1], lp.ARMS) < 0.3:
                d = Vector((v.co.x, v.co.y - J["Hips"].y, 0)); k = blouse * math.sin(t * math.pi); v.co += d.normalized() * k
    lp.collider(o, 0.004, 0.01); return o

def skirt(name, zbot, flare=0.16, ztop=None, gap=0.024, segs=44, rows=None, mass=0.3, bend=0.3, slit=None, frames=80, collide=False):
    """a skirt (of a tunic, gown, habit or surcoat) from the waist to zbot: shaped round the hips and legs, flaring to the hem, then let fall"""
    ztop = L["waist"] + 0.02 if ztop is None else ztop
    rows = rows or max(8, int((ztop - zbot) / 0.04))
    zs = [ztop + (zbot - ztop) * j / (rows - 1) for j in range(rows)]
    top = {}
    def rad(j, z, t):
        if j == 0: top[t] = lp.extent(z, t, notArms) + gap
        u = (ztop - z) / (ztop - zbot)
        return max(lp.extent(z, t, notArms) + gap, top[t] + flare * u ** 1.15)
    keep = None
    if slit:   # slits at front and back (for walking, riding): (height of the slit's top, angle half-width)
        zs_, hw = slit; keep = lambda j, i, z, t: not (z < zs_ and (lp.angd(t, -math.pi / 2) < hw or lp.angd(t, math.pi / 2) < hw))
    o = lp.sliced(name, zs, segs, rad, keep); lp.pin_rows(o, 1); lp.simulate(o, mass, bend, frames)
    if collide: lp.collider(o, 0.012, 0.04)   # only what a cloak or mantle will hang over
    return o

def over_layer(name, src, out=0.012, keep=None, zcut=None):
    """a garment worn over another: a copy of it (its drape and folds), pushed out, trimmed (keep(p) on face centres; zcut: hem height)"""
    o = src.copy(); o.data = src.data.copy(); o.name = name; lp.sc.collection.objects.link(o)
    for k in list(o.keys()): del o[k]
    bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table(); bm.normal_update()
    kill = [f for f in bm.faces if (keep and not keep(o.matrix_world @ f.calc_center_median())) or (zcut is not None and f.calc_center_median().z < zcut)]
    bmesh.ops.delete(bm, geom=kill, context="FACES"); bm.normal_update()
    cy = J["Hips"].y
    for v in bm.verts:
        n = Vector((v.co.x, v.co.y - cy, 0)); n = n.normalized() if n.length > 1e-4 else v.normal
        v.co += (v.normal if v.normal.dot(n) > 0 else -v.normal) * out * 0.5 + n * out * 0.5
    loose = [v for v in bm.verts if not v.link_faces]; bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(o.data); bm.free(); return o

def belt(name, z=None, w=0.028, over=()):
    z = L["waist"] if z is None else z
    srcs = [P[notArms]] + [np.array([(x.matrix_world @ v.co)[:] for v in x.data.vertices]) for x in over]
    S = np.vstack(srcs); cy = J["Hips"].y
    def rad(j, zz, t):
        m = np.abs(S[:, 2] - zz) < 0.03; d = S[m, :2] - [0, cy]; a = np.arctan2(d[:, 1], d[:, 0]); r = np.hypot(d[:, 0], d[:, 1]); s = lp.angd(a, t) < 0.3
        return (float(r[s].max()) if s.any() else 0.15) + 0.004
    o = lp.sliced(name, [z + w / 2, z - w / 2], 32, rad); return o

def hose(name, top=None):
    top = L["knee"] + 0.22 if top is None else top
    return lp.copy_faces(name, lambda i: (lp.wsum(i, lp.LEGS | lp.FEET | {"Hips"}) > 0.5 and P[i][2] < top and lp.wsum(i, {"LowerBack", "Spine"}) < 0.3), lambda i, co: 0.003)

def shoes(name, height=0.05, point=0.0):
    o = lp.copy_faces(name, lambda i: lp.wsum(i, lp.FEET) > 0.3 and P[i][2] < L["ankle"] + height, lambda i, co: 0.005)
    if point:   # a slightly longer, pointed toe (later 13th century)
        ymin = min((o.matrix_world @ v.co).y for v in o.data.vertices)
        for v in o.data.vertices:
            t = max(0.0, 1 - (v.co.y - ymin) / 0.06)
            if t > 0: v.co.y -= point * t * t; v.co.z = max(v.co.z, P[:, 2].min() + 0.004)
    return o

def wraps(name, turns=6, w=0.075):
    """leg wrappings (winingas): a wool band wound from the ankle to below the knee (Bayeux Tapestry; Owen-Crocker)"""
    bm = bmesh.new()
    for side, bone in ((1, "LeftLeg"), (-1, "RightLeg")):
        sel = lp.mask({bone, "LeftFoot" if side > 0 else "RightFoot"}, 0.3) & (P[:, 0] * side > 0)
        kn, an = J[bone], J["LeftFoot" if side > 0 else "RightFoot"]
        z0, z1 = L["ankle"] + 0.04, kn.z - 0.06; steps = turns * 24; prev = None
        def axis(z): u = (kn.z - z) / (kn.z - an.z); return kn.lerp(an, u)
        def legr(z, ang):   # the leg's cross-section as an oval (the body mesh is too coarse to follow point by point)
            m = sel & (np.abs(P[:, 2] - z) < 0.05)
            if m.sum() < 3: return 0.05
            Q = P[m, :2]; cxy = (Q.max(0) + Q.min(0)) / 2; ax_, ay_ = (Q.max(0) - Q.min(0)) / 2
            legr.c = cxy; return 1 / math.sqrt((math.cos(ang) / max(ax_, 0.02)) ** 2 + (math.sin(ang) / max(ay_, 0.02)) ** 2)
        for k in range(steps + 1):
            s = k / steps; z = z1 + (z0 - z1) * s; ang = s * turns * 2 * math.pi * side
            rr = np.mean([legr(z + dz, ang) for dz in (-0.02, 0, 0.02)]) + 0.007; legr(z, ang); c = legr.c
            p = Vector((c[0] + rr * math.cos(ang), c[1] + rr * math.sin(ang), z)); tilt = w * 0.5
            p = lp.clear_of_body(p, 0.009)
            a_, b_ = bm.verts.new(p + Vector((0, 0, tilt))), bm.verts.new(p - Vector((0, 0, tilt)))
            if prev: bm.faces.new((prev[0], prev[1], b_, a_))
            prev = (a_, b_)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return lp.from_bm(name, bm)

def cloak(name, zbot, pin_side=-1, open_w=1.7, gap=0.04, segs=40, mass=0.6, bend=0.08):
    """a cloak hung round the shoulders and fastened at one shoulder (pin_side -1: the right, leaving the sword arm free: Bayeux Tapestry)
    or at the front (pin_side 0), open down that side"""
    ztop = J["Neck"].z - 0.01; rows = max(10, int((ztop - zbot) / 0.05)); zs = [ztop + (zbot - ztop) * j / (rows - 1) for j in range(rows)]
    allS = np.ones(len(P), bool); top = {}
    op = math.pi if pin_side < 0 else 0.0 if pin_side > 0 else -math.pi / 2
    def rad(j, z, t):
        r = lp.extent(z, t, allS & ~lp.mask(lp.HEADN, 0.5) if z > L["shoulder"] - 0.02 else allS, band=0.035) + gap
        if j == 0: r = lp.extent(z, t, ~lp.mask({"Head"}, 0.4) & ~lp.mask(lp.ARMS, 0.2), band=0.03) + 0.012
        return r
    def keep(j, i, z, t):   # the opening down the fastened side, widening below the brooch
        u = (ztop - z) / (ztop - zbot); hw = open_w * min(1, u * 3.2) * 0.62
        return lp.angd(t, op) > hw or u < 0.08
    o = lp.sliced(name, zs, segs, rad, keep); lp.pin_rows(o, 1); lp.simulate(o, mass, bend, 140)
    return o

def head_surface(name, zbot_fn, thick, front_open=None, cone=0.35, hang=True, rows=22, segs=56, extra_r=None, top_close=True, ragged=0.0, smooth=3, top=None, sel=None):
    """a surface round the head (hair, coif, hood, veil): each column runs from the crown down to zbot_fn(theta) (so hems and hairlines
    are smooth curves, not steps); front_open(z, theta) -> True leaves the face open; below the skull it falls straight (hang)"""
    if top is not None: top_close = False
    top = L["top"] + thick * 0.6 if top is None else top; cy = L["hc"].y
    th = np.array([2 * math.pi * i / segs - math.pi / 2 for i in range(segs)])
    rng = np.random.default_rng(len(name)); rag = rng.uniform(-1, 1, segs); rag = (rag + np.roll(rag, 1) + np.roll(rag, -1)) / 3
    bots = np.array([zbot_fn(t) + ragged * rag[i] for i, t in enumerate(th)])
    zf = np.linspace(top if top_close else L["top"] + 0.01, bots.min() - 0.01, 110); sel = (headSel | lp.mask({"Neck", "Neck1"}, 0.5)) if sel is None else sel
    R = np.zeros((segs, len(zf)))
    for i, t in enumerate(th):
        env = 0.0
        for k, z in enumerate(zf):
            e = lp.extent(z, t, sel, band=0.02, cy=cy, cone=cone, default=0.0)
            env = max(env * 0.985, e) if hang else e; R[i, k] = env
    for _ in range(smooth): R = (R + np.roll(R, 1, 0) + np.roll(R, -1, 0)) / 3; R[:, 1:-1] = (R[:, 1:-1] * 2 + R[:, :-2] + R[:, 2:]) / 4
    bm = bmesh.new(); grid = []
    for i, t in enumerate(th):
        col = []
        for j in range(rows):
            f = j / (rows - 1); z = top - (top - bots[i]) * (f ** 0.9 if j else 0.0) - (0.004 if j == 0 and top_close else 0)
            r = float(np.interp(-z, -zf, R[i])) + thick * (1 - 0.6 * f ** 6)
            if extra_r: r += extra_r(z, t)
            r = max(r, 0.01 if j else 0.004)
            col.append(bm.verts.new((r * math.cos(t), cy + r * math.sin(t), z)))
        grid.append(col)
    for i in range(segs):
        i2 = (i + 1) % segs
        for j in range(rows - 1):
            if front_open:
                zc = (grid[i][j].co.z + grid[i][j + 1].co.z + grid[i2][j].co.z + grid[i2][j + 1].co.z) / 4
                if front_open(zc, th[i] + math.pi / segs): continue
            bm.faces.new((grid[i][j], grid[i][j + 1], grid[i2][j + 1], grid[i2][j]))
    if top_close:
        pole = bm.verts.new((0, cy, top + 0.002))
        for i in range(segs): bm.faces.new((pole, grid[i][0], grid[(i + 1) % segs][0]))
    loose = [v for v in bm.verts if not v.link_faces]; bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return lp.from_bm(name, bm)

FRONT = -math.pi / 2
def face_open(halfw=0.95, top_z=None, bot_z=None):
    top_z = L["eyez"] + 0.065 if top_z is None else top_z; bot_z = L["chin"] - 0.03 if bot_z is None else bot_z
    return lambda z, t: lp.angd(t, FRONT) < halfw and bot_z < z < top_z

def hair_english():
    """1066 English: hair to the nape and over the ears, parted (Bayeux Tapestry: the English long-haired and moustached)"""
    hl = L["eyez"] + 0.06
    def bot(t):
        a = lp.angd(t, FRONT); return hl if a < 1.0 else hl - (hl - (L["chin"] + 0.01)) * min(1, (a - 1.0) / 0.3) if a < 1.9 else L["chin"] + 0.01 - (L["chin"] - L["neck"] - 0.03) * min(1, (a - 1.9) / 0.5)
    return head_surface("hair_eng", bot, 0.010, ragged=0.010)
def hair_norman():
    """1066 Normans: the back of the head shaved up to the crown (Bayeux Tapestry), fringe in front"""
    hl = L["eyez"] + 0.065
    return head_surface("hair_nor", lambda t: (hl if lp.angd(t, FRONT) < 1.3 else hl + (L["hc"].z + 0.07 - hl) * min(1, (lp.angd(t, FRONT) - 1.3) / 0.5)), 0.008, ragged=0.003)
def hair_1285():
    """1285: hair bobbed to the jaw or neck, curled under at the ends (Maciejowski Bible c.1250; effigies)"""
    hl = L["eyez"] + 0.06; bot = L["chin"] + 0.005
    def b(t):
        a = lp.angd(t, FRONT); return hl if a < 1.05 else hl - (hl - bot) * min(1, (a - 1.05) / 0.3) if a < 1.9 else bot - 0.015 * min(1, (a - 1.9) / 0.4)
    return head_surface("hair_85", b, 0.012, extra_r=lambda z, t: 0.01 * max(0, 1 - (z - bot) / 0.035) if lp.angd(t, FRONT) > 1.2 else 0, ragged=0.005)

def moustache(name="moustache", droop=0.03):
    """two tapering strands from under the nose, drooping past the corners of the mouth"""
    fz = lambda z: (lambda m: float(P[m, 1].min()) if m.any() else L["hc"].y - 0.09)(headSel & (np.abs(P[:, 2] - z) < 0.008) & (np.abs(P[:, 0]) < 0.012))
    mz = L["chin"] + 0.40 * (L["eyez"] - L["chin"]); nz = L["chin"] + 0.53 * (L["eyez"] - L["chin"])
    bm = bmesh.new()
    for s in (1, -1):
        pts = []
        for k in range(8):
            u = k / 7; x = s * (0.004 + 0.034 * u); z = nz - 0.006 - 0.012 * u - droop * max(0, u - 0.55) / 0.45; y = fz(z) - 0.004 + 0.012 * u * u
            pts.append((Vector((x, y + 0.002, z)), 0.0075 * (1 - 0.7 * u) + 0.0015))
        rings = []
        for k, (p, r) in enumerate(pts):
            tg = (pts[min(k + 1, 7)][0] - pts[max(k - 1, 0)][0]).normalized(); n1 = tg.cross(Vector((0, 1, 0))).normalized(); n2 = tg.cross(n1)
            rings.append([bm.verts.new(p + (n1 * math.cos(a) + n2 * math.sin(a) * 0.6) * r) for a in np.linspace(0, 2 * math.pi, 6, endpoint=False)])
        for k in range(7):
            for i in range(6): bm.faces.new((rings[k][i], rings[k + 1][i], rings[k + 1][(i + 1) % 6], rings[k][(i + 1) % 6]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return lp.from_bm(name, bm)

def beard(name="beard", full=0.01):
    mz = L["chin"] + 0.40 * (L["eyez"] - L["chin"])
    def keep(i):
        p = P[i]; hw = lp.wsum(i, {"Head"}); nw = lp.wsum(i, {"Neck1", "Neck"})
        if hw < 0.4 and not (nw > 0.3 and p[2] > L["chin"] - 0.045 and p[1] < L["hc"].y): return False
        return p[2] < mz - 0.006 and p[1] < L["hc"].y + 0.03 and p[2] > L["chin"] - 0.05 and not (p[2] > mz - 0.02 and abs(p[0]) < 0.022 and p[1] < L["hc"].y - 0.07)
    return lp.copy_faces(name, keep, lambda i, co: full)

# ---------- the list: which garments, with the evidence for each ----------
def man():
    if want("tunic66"):   # knee-length wool tunic, long sleeves wrinkled at the forearm, bloused over the belt (Bayeux Tapestry; Owen-Crocker 2004)
        u = upper("tunic66_body", blouse=0.03, ruche=0.006); s = skirt("tunic66_skirt", L["knee"] + 0.01, flare=0.15, collide=True); tag("tunic66", (u, s), "copy", "wool"); s["fix"] = "skirt"; s["ztop"] = L["waist"] + 0.02; s["zbot"] = L["knee"]
    if want("hose"): tag("hose", hose("hose"), "copy", "wool")
    if want("wraps66"): tag("wraps66", wraps("wraps66"), "body", "wool")
    if want("shoes66"): tag("shoes66", shoes("shoes66", 0.045), "copy", "leather")
    if want("belt66"): tag("belt66", belt("belt66", w=0.02, over=[x for x in MADE.get("tunic66", ()) if x.name.endswith("_skirt")]), "skirt", "leather", ztop=L["waist"] + 0.05, zbot=L["knee"])
    # cloaks: workers' to the hip or mid-thigh, the better-off's to mid-calf, pinned on the right shoulder (Owen-Crocker p.234)
    if want("cloak66"): tag("cloak66", cloak("cloak66", (L["knee"] + L["hips"]) / 2 + 0.03, pin_side=-1), "cloak", "wool")
    if want("cloak66l"): tag("cloak66l", cloak("cloak66l", (L["knee"] + L["ankle"]) / 2 + 0.04, pin_side=-1), "cloak", "wool")
    if want("hair_eng"): tag("hair_eng", hair_english(), "head", "hair")
    if want("hair_nor"): tag("hair_nor", hair_norman(), "head", "hair")
    if want("moustache"): tag("moustache", moustache(), "head", "hair")
    if want("beard"): tag("beard", beard(), "copy", "hair")
def ring_band(name, plane_tilt, width, gap, sel, centre=None, z_shift=0.0, segs=48):
    """a band round the head in a tilted plane (a barbette: under the chin and over the crown)"""
    c = (L["hc"] if centre is None else centre) + Vector((0, 0, z_shift)); ca, sa = math.cos(plane_tilt), math.sin(plane_tilt)
    n = Vector((0, ca, -sa)); S = P[sel]; bm = bmesh.new(); rings = []
    for k in range(segs):
        ph = 2 * math.pi * k / segs; d = Vector((math.sin(ph), sa * math.cos(ph), ca * math.cos(ph))).normalized()   # up and back at the top, down and forward under the chin
        rel = S - np.array(c[:]); along = rel @ np.array(d[:]); perp = np.linalg.norm(rel - np.outer(along, d[:]), axis=1)
        m = (along > 0) & (perp < 0.025); r = (float(along[m].max()) if m.any() else 0.09) + gap
        p = c + d * r; rings.append((bm.verts.new(p + n * width / 2), bm.verts.new(p - n * width / 2)))
    for k in range(segs):
        a, b = rings[k], rings[(k + 1) % segs]; bm.faces.new((a[0], a[1], b[1], b[0]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return lp.from_bm(name, bm)

def band(name, z0, z1, gap, flare=0.0, segs=48):
    """an upright band round the head (a fillet): follows the head's outline, straight-sided"""
    S = headSel; zs = [z1, (z0 + z1) / 2, z0]; base = {}
    def rad(j, z, t):
        if t not in base: base[t] = lp.extent(z0, t, S, band=0.012, cy=L["hc"].y, cone=0.3, default=0.08) + gap
        return base[t] + flare * (z - z0) / (z1 - z0)
    return lp.sliced(name, zs, segs, rad, cy=L["hc"].y)

def woman():
    above_chest = notArms & (P[:, 2] > L["shoulder"] - 0.12)
    shoulders = headSel | lp.mask({"Neck", "Neck1"}, 0.5) | above_chest
    # 1066: gown to the ankle bone, gored skirt (hem about 2.5-3x the hips), sleeves to the wrist (Owen-Crocker pp.213-15)
    if want("gown66"):
        u = upper("gown66_body", ruche=0.004, cone=0.6); s = skirt("gown66_skirt", L["ankle"] + 0.025, flare=0.24, mass=0.35, collide=True)
        tag("gown66", (u, s), "copy", "wool"); s["fix"] = "skirt"; s["ztop"] = L["waist"] + 0.02; s["zbot"] = L["ankle"]
    if want("hose"): tag("hose", hose("hose"), "copy", "wool")
    if want("shoes66"): tag("shoes66", shoes("shoes66", 0.045), "copy", "leather")
    # the headrail: covers head and neck, falling to the shoulders, the face framed (Owen-Crocker pp.213, 220); then let fall over the shoulders
    if want("headrail66"):
        def bot(t): a = lp.angd(t, FRONT); return L["shoulder"] - 0.06 - 0.05 * min(1, a / 2.0) if a > 0.6 else L["shoulder"] - 0.0
        o = head_surface("headrail66", bot, 0.014, front_open=face_open(0.78, L["eyez"] + 0.045, L["chin"] - 0.012), sel=shoulders, rows=26, segs=48, cone=0.4)
        lp.pin_where(o, lambda p: p.z > L["eyez"] + 0.03); lp.simulate(o, 0.2, 0.15, 70, smooth=1); tag("headrail66", o, "head", "wool")
    if want("mantle66"): tag("mantle66", cloak("mantle66", L["knee"] - 0.18, pin_side=0, open_w=0.9, gap=0.045), "cloak", "wool")
    # 1285: cote to the instep, fitted by cut, sleeves tight from elbow to wrist; hem 3-4 m (Herjolfsnes-type gores)
    lp.COLLIDERS[:] = [body]
    if want("cote85w"):
        u = upper("cote85w_body", cone=0.6); s = skirt("cote85w_skirt", L["ankle"] - 0.01, flare=0.30, mass=0.35, collide=True)
        tag("cote85w", (u, s), "copy", "wool"); s["fix"] = "skirt"; s["ztop"] = L["waist"] + 0.02; s["zbot"] = L["ankle"]
    # the surcote over it, sleeveless with moderate armholes, 10 cm shorter, often another colour
    if want("surcote85w"):
        cu, cs = MADE["cote85w"]
        u = over_layer("surcote85w_body", cu, 0.02, keep=lambda p: lp.armt_pos(p) < -0.85 or abs(p.x) < lp.extent(p.z, 0, notArms) * 0.8)
        s = over_layer("surcote85w_skirt", cs, 0.02, zcut=L["ankle"] + 0.10)
        tag("surcote85w", (u, s), "copy", "wool"); s["fix"] = "skirt"; s["ztop"] = L["waist"] + 0.02; s["zbot"] = L["ankle"]
    # married women: the wimple (linen round the neck and under the chin, pinned up at the temples) and a veil over it (Egan & Pritchard p.291)
    if want("wimple85"):
        o = head_surface("wimple85", lambda t: L["neck"] - 0.035, 0.007, front_open=face_open(0.82, L["eyez"] + 0.06, L["chin"] - 0.004), top=L["eyez"] + 0.035, sel=shoulders, rows=14, segs=48, hang=False)
        lp.collider(o, 0.003, 0.01); tag("wimple85", o, "head", "linen")
    if want("veil85"):
        def vb(t): a = lp.angd(t, FRONT); return L["eyez"] + 0.045 if a < 0.75 else L["chin"] - 0.03 if a < 1.7 else L["shoulder"] - 0.1
        o = head_surface("veil85", vb, 0.018, sel=shoulders, rows=24, segs=48, cone=0.4, ragged=0.004)
        lp.pin_where(o, lambda p: p.z > L["eyez"] + 0.05); lp.simulate(o, 0.12, 0.08, 60, smooth=1); tag("veil85", o, "head", "linen")
    # the fashionable alternative: barbette under the chin and over the crown, a fillet round the brow, hair in a silk net at the sides
    if want("barbette85"): tag("barbette85", ring_band("barbette85", math.radians(30), 0.032, 0.006, headSel, centre=L["hc"] + Vector((0, -0.028, -0.016))), "head", "linen")
    if want("fillet85"): tag("fillet85", band("fillet85", L["eyez"] + 0.055, L["eyez"] + 0.115, 0.011, 0.002), "head", "linen")
    if want("net85"):
        ez = L["eyez"]
        def nb(t): a = lp.angd(t, FRONT); return ez + 0.05 if a < 0.95 else ez - 0.055 if a < 2.3 else ez - 0.075
        o = head_surface("net85", nb, 0.007, hang=False, extra_r=lambda z, t: 0.024 * math.exp(-((z - (ez - 0.02)) / 0.028) ** 2) * max(0, abs(math.cos(t)) - 0.35) / 0.65, rows=20, segs=48)
        tag("net85", o, "head", "hair")
    if want("mantle85w"): tag("mantle85w", cloak("mantle85w", L["ankle"] + 0.12, pin_side=0, open_w=0.8, gap=0.045), "cloak", "wool")
def liripipe(name, length=0.15, r0=0.022):
    """the hood's tail: a short tube from the back of the crown (13th c.: absent or 5-20 cm; long ones are 14th c.)"""
    top = Vector((0, L["hc"].y + 0.075, L["top"] - 0.03)); bm = bmesh.new(); rings = []
    for k in range(7):
        u = k / 6; p = top + Vector((0, 0.03 * u + 0.02 * u * u, -length * u)); r = r0 * (1 - 0.55 * u) + 0.004
        rings.append([bm.verts.new(p + Vector((r * math.cos(a), r * math.sin(a) * 0.8, 0))) for a in np.linspace(0, 2 * math.pi, 8, endpoint=False)])
    for k in range(6):
        for i in range(8): bm.faces.new((rings[k][i], rings[k + 1][i], rings[k + 1][(i + 1) % 8], rings[k][(i + 1) % 8]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return lp.from_bm(name, bm)

def hat(name, brim=0.1, z=None):
    """a broad-brimmed straw hat with a low round crown (Maciejowski Bible: harvesters, carters)"""
    z = L["eyez"] + 0.07 if z is None else z
    crown = head_surface(name + "_crown", lambda t: z, 0.028, hang=False, rows=8, segs=32)
    bm = bmesh.new(); rings = []
    for k, (dr, dz) in enumerate([(0, 0), (brim * 0.5, -0.008), (brim, -0.025)]):
        ring = []
        for i in range(32):
            t = 2 * math.pi * i / 32 - math.pi / 2; r = lp.extent(z + 0.005, t, headSel, band=0.012, cy=L["hc"].y, default=0.08) + 0.03 + dr
            ring.append(bm.verts.new((r * math.cos(t), L["hc"].y + r * math.sin(t), z + dz)))
        rings.append(ring)
    for k in range(2):
        for i in range(32): bm.faces.new((rings[k][i], rings[k + 1][i], rings[k + 1][(i + 1) % 32], rings[k][(i + 1) % 32]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return crown, lp.from_bm(name + "_brim", bm)

def purse(name, side=-1):
    """a drawstring purse of tawed (whitish) leather on the girdle, to the right of the buckle (Egan & Pritchard pp.342-43)"""
    ang = -math.pi / 2 + side * 0.45; r = lp.extent(L["waist"] - 0.05, ang, notArms) + 0.03; c = Vector((r * math.cos(ang), J["Hips"].y + r * math.sin(ang), L["waist"] - 0.07))
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=1.0)
    for v in bm.verts: v.co = c + Vector((v.co.x * 0.055, v.co.y * 0.02, v.co.z * 0.06 - 0.01 * v.co.z ** 2))
    return lp.from_bm(name, bm)

def girdle_end(name, length=0.4, w=0.018):
    """the free end of a long girdle hanging beside the buckle (13th-14th c.: 'often reached almost to the feet'; Egan & Pritchard pp.35-36)"""
    ang = -math.pi / 2 + 0.25; r0 = lp.extent(L["waist"], ang, notArms) + 0.035; bm = bmesh.new(); prev = None
    for k in range(9):
        u = k / 8; z = L["waist"] - length * u; r = max(r0, lp.extent(z, ang, notArms) + 0.03) + 0.015 * u
        p = Vector((r * math.cos(ang), J["Hips"].y + r * math.sin(ang), z)); t = Vector((-math.sin(ang), math.cos(ang), 0)) * w / 2
        a, b = bm.verts.new(p - t), bm.verts.new(p + t)
        if prev: bm.faces.new((prev[0], prev[1], b, a))
        prev = (a, b)
    return lp.from_bm(name, bm)

def man85():
    lp.COLLIDERS[:] = [body]   # the 1066 garments are not in the way of the 1285 ones
    # 1285: cote at the knee (workers) or mid-calf (the better-off): 4 gores, sleeves deep at the armhole, tight at the wrist (DRESS.md B1, B2)
    for key, zb, fl in (("cote85", L["knee"] - 0.05, 0.17), ("cote85l", (L["knee"] + L["ankle"]) / 2, 0.22)):
        if not want(key): continue
        u = upper(key + "_body", blouse=0.015, cone=0.45); s = skirt(key + "_skirt", zb, flare=fl)
        tag(key, (u, s), "copy", "wool"); s["fix"] = "skirt"; s["ztop"] = L["waist"] + 0.02; s["zbot"] = L["ankle"] if key == "cote85l" else L["knee"]
    if want("surcote85") and "cote85l" in MADE:   # sleeveless, long armholes, 10 cm shorter than the cote
        cu, cs = MADE["cote85l"]
        u = over_layer("surcote85_body", cu, 0.02, keep=lambda p: lp.armt_pos(p) < -0.85 or abs(p.x) < lp.extent(p.z, 0, notArms) * 0.78)
        s = over_layer("surcote85_skirt", cs, 0.02, zcut=(L["knee"] + L["ankle"]) / 2 + 0.10)
        tag("surcote85", (u, s), "copy", "wool"); s["fix"] = "skirt"; s["ztop"] = L["waist"] + 0.02; s["zbot"] = L["ankle"]
    above_chest = notArms & (P[:, 2] > L["shoulder"] - 0.2); shoulders = headSel | lp.mask({"Neck", "Neck1"}, 0.5) | above_chest
    if want("hood85"):   # hood with a shoulder cape to mid-chest, face framed, a short tail
        def hb(t): a = lp.angd(t, FRONT); return L["shoulder"] - 0.13 - 0.03 * min(1, a / 2)
        o = head_surface("hood85", hb, 0.016, front_open=face_open(0.8, L["eyez"] + 0.055, L["chin"] - 0.02), sel=shoulders, rows=26, segs=48, cone=0.4)
        lp.pin_where(o, lambda p: p.z > L["eyez"] + 0.03); lp.simulate(o, 0.3, 0.2, 60, smooth=1)
        tag("hood85", (o, liripipe("hood85_tail")), "head", "wool")
    if want("coif85"):   # close linen cap over the hair and ears, tied under the chin (Maciejowski Bible)
        def cb(t): a = lp.angd(t, FRONT); return L["eyez"] + 0.055 if a < 0.85 else L["chin"] + 0.015 if a < 1.9 else L["chin"] + 0.01
        o = head_surface("coif85", cb, 0.007, hang=False, rows=18, segs=48)
        ties = ring_band("coif85_ties", math.radians(10), 0.012, 0.004, headSel | lp.mask({"Neck", "Neck1"}, 0.5), centre=L["hc"] + Vector((0, -0.005, -0.02)))
        bm = bmesh.new(); bm.from_mesh(ties.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z > L["chin"] + 0.03], context="FACES"); bm.to_mesh(ties.data); bm.free()
        tag("coif85", (o, ties), "head", "linen")
    if want("hat85"): tag("hat85", hat("hat85"), "head", "straw")
    if want("shoes85"): tag("shoes85", shoes("shoes85", 0.06, point=0.022), "copy", "leather")
    if want("belt85"): tag("belt85", (belt("belt85", w=0.018, over=[x for x in MADE.get("cote85", ()) if x.name.endswith("_skirt")]), girdle_end("belt85_end", 0.22)), "skirt", "leather", ztop=L["waist"] + 0.05, zbot=L["knee"])
    if want("purse85"): tag("purse85", purse("purse85"), "skirt", "tawed", ztop=L["waist"] + 0.05, zbot=L["knee"])
    if want("hair_85"): tag("hair_85", hair_1285(), "head", "hair")

# children dress as small adults (Owen-Crocker p.102; DRESS.md A5, B5): boys in short tunics and hose, girls in ankle-length gowns, bareheaded with plaits
if SEX == "b" and ONLY is None: ONLY = {"tunic66", "hose", "shoes66", "belt66", "hair_eng", "cote85", "hood85", "shoes85", "belt85", "hair_85"}
if SEX == "g" and ONLY is None: ONLY = {"gown66", "hose", "shoes66", "cote85w"}
if SEX in ("m", "b"): man(); man85()
if SEX in ("f", "g"): woman()
for k, v in MADE.items():
    for o in (v if isinstance(v, tuple) else (v,)):
        for p in o.data.polygons: p.use_smooth = True
    print("MADE", k, [o.name for o in (v if isinstance(v, tuple) else (v,))])
bpy.ops.wm.save_as_mainfile(filepath=OUT + NAME + "_dressed_raw.blend")
print("DONE")
