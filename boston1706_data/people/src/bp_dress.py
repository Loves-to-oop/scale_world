# Dress one MakeHuman body (from lp_body.py) in every garment it may wear in Boston in January 1706 (the garment tools are those of
# london_data/people/src/lp_dress.py); each garment is its own mesh,
# named for the page to switch on per person, near-white textures so the page can dye each one. Usage:
#   Blender -b --python lp_dress.py -- NAME SEX [only,these,garments]
# Evidence for each garment: see the notes beside it and boston1706_data/people/DRESS_1706.md.
import bpy, bmesh, sys, os, math, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lp_lib as lp
from mathutils import Vector
args = sys.argv[sys.argv.index("--") + 1:]; NAME, SEX = args[0], args[1]; ONLY = set(args[2].split(",")) if len(args) > 2 and args[2] else None
OUT = "/tmp/research/boston_people/"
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


# ---------- 1706: the garments, with the evidence for each (DRESS_1706.md section numbers in brackets) ----------
def on_arm(p, r=0.09):
    """is p on an arm (near the line from the shoulder joint to the hand)?"""
    side = "Left" if p.x > 0 else "Right"; a, b = J[side + "Arm"], J[side + "Hand"]; ab = b - a; t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (p - (a + ab * t)).length < r
def trim(o, drop):
    """delete the faces whose centre satisfies drop(p)"""
    bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if drop(o.matrix_world @ f.calc_center_median())], context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]; bmesh.ops.delete(bm, geom=loose, context="VERTS"); bm.to_mesh(o.data); bm.free(); return o
def strip(name, pts, w):
    """a flat hanging strip through points (neckcloth ends, bands)"""
    bm = bmesh.new(); prev = None
    for p in pts:
        a, b = bm.verts.new(p + Vector((-w / 2, 0, 0))), bm.verts.new(p + Vector((w / 2, 0, 0)))
        if prev: bm.faces.new((prev[0], prev[1], b, a))
        prev = (a, b)
    return lp.from_bm(name, bm)
def front_y(z, xs=0.0):
    m = (np.abs(P[:, 2] - z) < 0.012) & (np.abs(P[:, 0] - xs) < 0.02) & notArms
    return float(P[m, 1].min()) if m.any() else J["Hips"].y - 0.12
def neck_ring(name, z0, z1, gap):
    S = lp.mask({"Neck", "Neck1"}, 0.3) | headSel
    return lp.sliced(name, [z1, (z0 + z1) / 2, z0], 32, lambda j, z, t: lp.extent(z, t, S, band=0.012, cy=J["Neck"].y, cone=0.35, default=0.06) + gap, cy=J["Neck"].y)
def cock(brim_obj, amount=1.0):
    """the cocked hat of the 1700s: the round brim folded up on three sides, so that seen from above it is a triangle with a point at the
    front; whatever lies outside the triangle stands up as a wall [4.2]"""
    cy = L["hc"].y; rs = [math.hypot(v.co.x, v.co.y - cy) for v in brim_obj.data.vertices]; r0 = min(rs); Rc = max(rs) * 1.12
    for v, r in zip(brim_obj.data.vertices, rs):
        t = math.atan2(v.co.y - cy, v.co.x); a = (t - FRONT) % (2 * math.pi / 3) - math.pi / 3; rt = Rc * 0.5 / math.cos(a)
        if r > rt: e = r - rt; k = rt / r; v.co.x *= k; v.co.y = cy + (v.co.y - cy) * k; v.co.z += e * amount
    return brim_obj
def hat06(name, brim=0.1):
    """a black felt hat sized to sit over a wig or the hair: a low round crown and a brim"""
    z = L["eyez"] + 0.1
    crown = head_surface(name + "_crown", lambda t: z - 0.01, 0.05, hang=False, rows=8, segs=32, top=L["top"] + 0.075)
    bm = bmesh.new(); rings = []
    for k, (dr, dz) in enumerate([(brim * f, -0.016 * f) for f in (0, 0.2, 0.4, 0.6, 0.8, 1.0)]):
        ring = []
        for i in range(48):
            t = 2 * math.pi * i / 48 - math.pi / 2; r = lp.extent(z - 0.02, t, headSel, band=0.02, cy=L["hc"].y, default=0.08) + 0.06 + dr
            ring.append(bm.verts.new((r * math.cos(t), L["hc"].y + r * math.sin(t), z + dz)))
        rings.append(ring)
    for k in range(5):
        for i in range(48): bm.faces.new((rings[k][i], rings[k + 1][i], rings[k + 1][(i + 1) % 48], rings[k][(i + 1) % 48]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return crown, lp.from_bm(name + "_brim", bm)
def man06():
    lp.COLLIDERS[:] = [body]
    # the coat: knee-length, fitted to the waist, the skirts flaring, vents at the back and sides; collarless; deep cuffs [4.2]
    if want("coat06"):
        u = upper("coat06_body", sleeve_push=0.014, cone=0.45); s = skirt("coat06_skirt", L["knee"] - 0.02, flare=0.2, slit=(L["hips"] - 0.02, 0.2))
        tag("coat06", (u, s), "copy", "wool"); s["fix"] = "skirt"; s["ztop"] = L["waist"] + 0.02; s["zbot"] = L["knee"]
        tag("cuffs06", over_layer("cuffs06", u, 0.02, keep=lambda p: on_arm(p) and 0.5 < lp.armt_pos(p) < 0.97), "copy", "wool")
    # the working man's jacket (the advertisements' "Jacket"): to the upper thigh [4.2, C7, C8]
    if want("jacket06"):
        u = upper("jacket06_body", sleeve_push=0.012, cone=0.45); s = skirt("jacket06_skirt", L["hips"] - 0.2, flare=0.1)
        tag("jacket06", (u, s), "copy", "wool"); s["fix"] = "skirt"; s["ztop"] = L["waist"] + 0.02; s["zbot"] = L["knee"]
    # the watch coat: a loose greatcoat to the calf with a cape over the shoulders [4.2]
    if want("watchcoat06"):
        u = upper("watchcoat06_body", sleeve_push=0.024, cone=0.5); s = skirt("watchcoat06_skirt", (L["knee"] + L["ankle"]) / 2 + 0.03, flare=0.24, gap=0.04)
        tag("watchcoat06", (u, s), "copy", "wool"); s["fix"] = "skirt"; s["ztop"] = L["waist"] + 0.02; s["zbot"] = L["ankle"]
    # breeches, gathered at the knee; stockings pulled up over the knee band [4.2]
    if want("breeches06"):
        tag("breeches06", lp.copy_faces("breeches06", lambda i: lp.wsum(i, lp.LEGS | {"Hips"}) > 0.5 and L["knee"] - 0.06 < P[i][2] < L["waist"] + 0.03 and lp.wsum(i, {"Spine"}) < 0.3, lambda i, co: 0.012), "copy", "wool")
    if want("stockings06"): tag("stockings06", hose("stockings06", top=L["knee"] + 0.07), "copy", "wool")
    if want("shoes06"): tag("shoes06", shoes("shoes06", 0.055), "copy", "leather")
    # the neckcloth: linen wound at the throat, the ends hanging to the upper chest; ministers and magistrates: bands [4.2, C3]
    if want("neckcloth06"):
        z = J["Neck"].z; ring = neck_ring("neckcloth06_ring", z - 0.02, z + 0.025, 0.004); fy = front_y(L["shoulder"] - 0.02) - 0.03
        ends = strip("neckcloth06_ends", [Vector((0, fy, L["shoulder"] + 0.02)), Vector((0, fy - 0.004, L["shoulder"] - 0.06)), Vector((0, fy - 0.006, L["shoulder"] - 0.14))], 0.05)
        tag("neckcloth06", (ring, ends), "copy", "linen")
    if want("bands06"):
        fy = front_y(L["shoulder"] + 0.01) - 0.028
        tag("bands06", (strip("bands06_l", [Vector((-0.016, fy, L["chin"] - 0.03)), Vector((-0.016, fy - 0.004, L["chin"] - 0.1))], 0.028), strip("bands06_r", [Vector((0.016, fy, L["chin"] - 0.03)), Vector((0.016, fy - 0.004, L["chin"] - 0.1))], 0.028)), "copy", "linen")
    # hats of black felt: cocked on three sides, or the broad flat brim of ministers and the old guard [4.2, C3]
    if want("hat06"): c, b = hat06("hat06", brim=0.1); cock(b, 1.0); tag("hat06", (c, b), "head", "wool")
    if want("hat06b"): tag("hat06b", hat06("hat06b", brim=0.11), "head", "wool")
    if want("cap06"):   # the mariner's knitted cap [C12]
        tag("cap06", head_surface("cap06", lambda t: L["eyez"] + 0.045, 0.012, hang=False, rows=12, segs=40, extra_r=lambda z, t: 0.006), "head", "wool")
    if want("skullcap06"): tag("skullcap06", head_surface("skullcap06", lambda t: L["eyez"] + 0.085, 0.006, hang=False, rows=10, segs=40), "head", "wool")
    # wigs and hair: the full-bottomed periwig of merchants and the fashionable; own hair to the shoulders (ministers, Sewall); short [3.1]
    hl = L["eyez"] + 0.065
    if want("wig06"):
        def wb(t): a = lp.angd(t, FRONT); return hl if a < 0.95 else L["shoulder"] - 0.02 - 0.06 * min(1, (a - 0.95) / 1.2)
        tag("wig06", head_surface("wig06", wb, 0.034, ragged=0.03, extra_r=lambda z, t: (0.05 * max(0, min(1, (L["eyez"] - z) / 0.12)) + 0.012 * math.sin(z * 90) ) * (0.7 + 0.3 * abs(math.sin(t * 9))) if lp.angd(t, FRONT) > 0.85 else 0.01, rows=30, segs=64), "head", "hair")
    if want("hair06"):
        def hb(t): a = lp.angd(t, FRONT); return hl if a < 1.0 else L["chin"] - 0.02 - (L["chin"] - L["shoulder"] + 0.0) * min(1, (a - 1.0) / 1.0)
        tag("hair06", head_surface("hair06", hb, 0.011, ragged=0.012), "head", "hair")
    if want("hair06s"):
        def sb(t): a = lp.angd(t, FRONT); return hl if a < 1.05 else L["chin"] + 0.02 if a < 2.0 else L["neck"] + 0.02
        tag("hair06s", head_surface("hair06s", sb, 0.009, ragged=0.006), "head", "hair")
    # the cloak, fastened at the neck (older men, ministers in the street: Laroon 1687) [4.2, C3]
    if want("cloak06"): tag("cloak06", cloak("cloak06", L["knee"] + 0.02, pin_side=0, open_w=0.55, gap=0.05), "cloak", "wool")
    if want("mittens06"): tag("mittens06", lp.copy_faces("mittens06", lambda i: lp.armt(i) > 0.82, lambda i, co: 0.008), "copy", "wool")
def woman06():
    lp.COLLIDERS[:] = [body]
    above_chest = notArms & (P[:, 2] > L["shoulder"] - 0.12); shoulders = headSel | lp.mask({"Neck", "Neck1"}, 0.5) | above_chest
    # the gown (a plain mantua or closed gown), sleeves to the elbow with a turned-back cuff, over petticoats to the ankle [4.3, C5]
    if want("gown06"):
        u = upper("gown06_body", cone=0.6); trim(u, lambda p: on_arm(p) and lp.armt_pos(p) > 0.32); s = skirt("gown06_skirt", L["ankle"] + 0.015, flare=0.3, mass=0.35, collide=True)
        tag("gown06", (u, s), "copy", "wool"); s["fix"] = "skirt"; s["ztop"] = L["waist"] + 0.02; s["zbot"] = L["ankle"]
        tag("cuffs06w", over_layer("cuffs06w", u, 0.011, keep=lambda p: on_arm(p) and 0.2 < lp.armt_pos(p) < 0.33), "copy", "linen")   # the cuff with the shift's ruffle
        # the apron: a smooth panel over the front of the skirt, from the waist to a hand above the hem (Freake, Mason, Gibbs portraits)
        S = np.array([(s.matrix_world @ v.co)[:] for v in s.data.vertices]); cy = J["Hips"].y
        def arad(j, z, t):
            m = np.abs(S[:, 2] - z) < 0.03; d = S[m, :2] - [0, cy]; ang = np.arctan2(d[:, 1], d[:, 0]); r = np.hypot(d[:, 0], d[:, 1]); k = lp.angd(ang, t) < 0.25
            return (float(r[k].max()) if k.any() else 0.2) + 0.01
        zt, zb = L["waist"] + 0.01, L["ankle"] + 0.14; zs = [zt + (zb - zt) * k / 13 for k in range(14)]
        ap = lp.sliced("apron06", zs, 60, arad, keep=lambda j, i, z, t: lp.angd(t, FRONT) < 0.62)
        tag("apron06", ap, "skirt", "linen", ztop=L["waist"] + 0.02, zbot=L["ankle"])
        # the neckerchief: linen folded and pinned round the neck and over the shoulders, a point down the back (as a small cape)
        tag("kerchief06", cloak("kerchief06", L["shoulder"] - 0.16, pin_side=0, open_w=0.25, gap=0.016, mass=0.2, bend=0.2), "cloak", "linen")
    if want("stockings06"): tag("stockings06", hose("stockings06", top=L["knee"] + 0.07), "copy", "wool")
    if want("shoes06w"): tag("shoes06w", shoes("shoes06w", 0.05), "copy", "leather")
    # the linen cap, close round the face; the hood over it out of doors (black, or scarlet); the hooded cloak [4.3, C5]
    if want("cap06w"):
        def cb(t): a = lp.angd(t, FRONT); return L["eyez"] + 0.06 if a < 0.85 else L["chin"] + 0.025 if a < 2.0 else L["neck"] + 0.03
        tag("cap06w", head_surface("cap06w", cb, 0.008, hang=False, rows=18, segs=48), "head", "linen")
    if want("hood06"):
        def hb(t): a = lp.angd(t, FRONT); return L["shoulder"] - 0.03 - 0.04 * min(1, a / 2)
        o = head_surface("hood06", hb, 0.02, front_open=face_open(0.82, L["eyez"] + 0.07, L["chin"] - 0.025), sel=shoulders, rows=26, segs=48, cone=0.4)
        lp.pin_where(o, lambda p: p.z > L["eyez"] + 0.03); lp.simulate(o, 0.25, 0.2, 60, smooth=1); tag("hood06", o, "head", "wool")
    if want("cloak06w"): tag("cloak06w", cloak("cloak06w", L["knee"] - 0.12, pin_side=0, open_w=0.7, gap=0.05), "cloak", "wool")
    if want("mittens06"): tag("mittens06", lp.copy_faces("mittens06", lambda i: lp.armt(i) > 0.35, lambda i, co: 0.008), "copy", "wool")   # knitted, to the elbow
# children: boys breeched at about six wear small men's clothes; girls dress as small women [4.4]
if SEX == "b" and ONLY is None: ONLY = {"coat06", "cuffs06", "breeches06", "stockings06", "shoes06", "hat06b", "hair06s", "neckcloth06", "mittens06"}
if SEX == "g" and ONLY is None: ONLY = {"gown06", "cuffs06w", "apron06", "kerchief06", "stockings06", "shoes06w", "cap06w", "hood06", "cloak06w", "mittens06"}
if SEX in ("m", "b"): man06()
if SEX in ("f", "g"): woman06()
for k, v in MADE.items():
    for o in (v if isinstance(v, tuple) else (v,)):
        for p in o.data.polygons: p.use_smooth = True
    print("MADE", k, [o.name for o in (v if isinstance(v, tuple) else (v,))])
bpy.ops.wm.save_as_mainfile(filepath=OUT + NAME + "_dressed_raw.blend")
print("DONE")
