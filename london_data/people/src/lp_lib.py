# Shared tools for dressing the London people (1066 / 1285) in Blender: body landmarks, surfaces wrapped round the body's own shape,
# cloth simulation, skin weights copied from the body, cloth and hair textures. Used by lp_dress.py.
import bpy, bmesh, math, numpy as np
from mathutils import Vector, Matrix, kdtree
sc = None; rig = body = None; J = {}; P = None; W = {}; G = {}; GI = {}

HEADN = {"Neck", "Neck1", "Head"}
FORE = {"LeftForeArm", "RightForeArm", "LeftHand", "RightHand", "LThumb", "RThumb", "LeftFingerBase", "RightFingerBase", "LeftHandFinger1", "RightHandFinger1"}
HANDS = {"LeftHand", "RightHand", "LThumb", "RThumb", "LeftFingerBase", "RightFingerBase", "LeftHandFinger1", "RightHandFinger1"}
ARMS = FORE | {"LeftArm", "RightArm"}
LEGS = {"LeftUpLeg", "RightUpLeg", "LHipJoint", "RHipJoint", "LeftLeg", "RightLeg"}
FEET = {"LeftFoot", "RightFoot", "LeftToeBase", "RightToeBase"}
L = {}   # landmarks (heights etc.)

def setup(blend, proxy_key):
    global sc, rig, body, P, W, GI
    bpy.ops.wm.open_mainfile(filepath=blend); sc = bpy.context.scene
    rig = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]
    body = [o for o in bpy.data.objects if o.type == "MESH" and proxy_key in o.name][0]
    J.update({b.name: rig.matrix_world @ b.head_local for b in rig.data.bones})
    GI = {g.index: g.name for g in body.vertex_groups}
    P = np.array([(body.matrix_world @ v.co)[:] for v in body.data.vertices])
    for v in body.data.vertices: W[v.index] = {GI[g.group]: g.weight for g in v.groups if GI[g.group] in rig.data.bones}
    globals()["P"] = P
    eyes = [o for o in bpy.data.objects if o.name.endswith("low-poly")][0]
    E = np.array([(eyes.matrix_world @ v.co)[:] for v in eyes.data.vertices])
    head = np.array([wsum(i, {"Head"}) > 0.6 for i in range(len(P))])
    L.update(top=float(P[:, 2].max()), eyez=float(E[:, 2].mean()), eyey=float(E[:, 1].min()), waist=J["LowerBack"].z + 0.02, knee=J["LeftLeg"].z, ankle=J["LeftFoot"].z,
             neck=J["Neck"].z, shoulder=J["LeftArm"].z, hips=J["Hips"].z, hc=Vector((0, float(P[head, 1].mean()), float(P[head, 2].mean()))))
    front = head & (P[:, 1] < L["hc"].y - 0.04)
    L["chin"] = float(P[front, 2].min()); L["brow"] = L["eyez"] + 0.035; L["H"] = L["top"]
    print("LANDMARKS", {k: (round(v, 3) if isinstance(v, float) else tuple(round(c, 3) for c in v)) for k, v in L.items()})

def wsum(i, names): return sum(w for g, w in W[i].items() if g in names)
def armt(i):
    """how far along the forearm a body vertex is: below 0 above the elbow, 1 at the wrist, more on the hand (-9: not on an arm)"""
    if wsum(i, ARMS) < 0.3: return -9.0
    return armt_pos(Vector(P[i]))
def armt_pos(p):
    side = "Left" if p.x > 0 else "Right"; e, w = J[side + "ForeArm"], J[side + "Hand"]; ax = w - e
    return (p - e).dot(ax) / ax.length_squared
MASK = {}
def mask(names, thr):
    k = (tuple(sorted(names)), thr)
    if k not in MASK: MASK[k] = np.array([wsum(i, names) > thr for i in range(len(P))])
    return MASK[k]

def link(name, me): o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def from_bm(name, bm): me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return link(name, me)
def angd(a, b): return np.abs((a - b + np.pi) % (2 * np.pi) - np.pi)

def extent(z, ang, sel=None, band=0.03, cx=0.0, cy=None, cone=0.3, default=0.1):
    """distance of the body's surface from the vertical line (cx, cy) in direction ang, around height z, over the vertices in sel"""
    cy = J["Hips"].y if cy is None else cy
    m = np.abs(P[:, 2] - z) < band
    if sel is not None: m &= sel
    if not m.any(): return default
    d = P[m, :2] - [cx, cy]; a = np.arctan2(d[:, 1], d[:, 0]); r = np.hypot(d[:, 0], d[:, 1]); s = angd(a, ang) < cone
    return float(r[s].max()) if s.any() else default

def sliced(name, zs, NS, radius, keep=None, cx=0.0, cy=None, close_top=False, thetas=None, wrap=True):
    """a surface of rings at heights zs (top first); ring j has NS points at angles theta (0 = +x, -pi/2 = the front, -y),
    radius(j, z, theta) from the centre line; keep(j, i, z, theta) -> False drops that quad (openings for the face etc.)"""
    cy = J["Hips"].y if cy is None else cy
    th = thetas if thetas is not None else [2 * math.pi * i / NS - math.pi / 2 for i in range(NS)]
    n = len(th); bm = bmesh.new(); rings = []
    for j, z in enumerate(zs):
        ring = []
        for i, t in enumerate(th):
            r = radius(j, z, t); ring.append(bm.verts.new((cx + r * math.cos(t), cy + r * math.sin(t), z)))
        rings.append(ring)
    nq = n if wrap else n - 1
    for j in range(len(zs) - 1):
        for i in range(nq):
            if keep and not keep(j, i, zs[j], th[i]): continue
            bm.faces.new((rings[j][i], rings[j + 1][i], rings[j + 1][(i + 1) % n], rings[j][(i + 1) % n]))
    if close_top:
        z0 = zs[0]; pole = bm.verts.new((cx, cy, z0 + 0.004))
        for i in range(nq):
            if keep and not keep(-1, i, z0, th[i]): continue
            bm.faces.new((pole, rings[0][i], rings[0][(i + 1) % n]))
    loose = [v for v in bm.verts if not v.link_faces]; bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = from_bm(name, bm); o["ring_n"] = n; return o

def copy_faces(name, keep, push):
    """a copy of the body's faces whose vertices all pass keep(index), pushed out along the normals by push(index, co) (keeps body UVs and weights)"""
    me = body.data.copy(); o = link(name, me); o.matrix_world = body.matrix_world.copy()
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not all(keep(v.index) for v in f.verts)], context="FACES"); bm.normal_update()
    for v in bm.verts: v.co += v.normal * push(v.index, v.co)
    loose = [v for v in bm.verts if not v.link_faces]; bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(me); bm.free(); return o

def loosen(o, sel_body, above=0.32, gap=0.018, cx=0.0, cy=None, arms_push=0.008, armw=0.45, cone=0.36):
    """make cloth hang from the widest point above (shoulders, chest, shoulder blades) instead of following every hollow of the body"""
    cy = J["Spine"].y if cy is None else cy
    T = P[sel_body]; d0 = T[:, :2] - [cx, cy]; A = np.arctan2(d0[:, 1], d0[:, 0]); R = np.hypot(d0[:, 0], d0[:, 1])
    kd = nearest_kd()
    for v in o.data.vertices:
        p = o.matrix_world @ v.co; bi = kd.find(p)[1]
        if wsum(bi, ARMS) > armw: v.co += v.normal * arms_push; continue
        d = np.array([p.x, p.y]) - [cx, cy]; ang = math.atan2(d[1], d[0]); r = math.hypot(*d)
        m = (T[:, 2] >= p.z - 0.01) & (T[:, 2] <= p.z + above) & (angd(A, ang) < cone) & (T[:, 2] < J["Neck"].z - 0.03)
        if not m.any(): continue
        env = float(R[m].max()) + gap
        if env > r: k = env / max(r, 1e-3); v.co.x = cx + d[0] * k; v.co.y = cy + d[1] * k

_BVH = None
def body_bvh():
    global _BVH
    if _BVH is None:
        from mathutils.bvhtree import BVHTree
        dg = bpy.context.evaluated_depsgraph_get(); _BVH = BVHTree.FromObject(body, dg)
    return _BVH
def clear_of_body(p, clear):
    """p moved out along the body's surface normal until it is at least `clear` outside the surface"""
    co, n, idx, d = body_bvh().find_nearest(p)
    if co is None: return p
    co = body.matrix_world @ co; n = (body.matrix_world.to_3x3() @ n).normalized(); off = (p - co).dot(n)
    return p + n * (clear - off) if off < clear else p
def smooth_clear(o, iters=5, clear=0.009, only=None):
    """smooth a garment copied from the body (so it shows cloth, not anatomy), then push any point back out to clear the body"""
    bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table()
    vs = [v for v in bm.verts if not v.is_boundary and (only is None or only(o.matrix_world @ v.co))]
    for _ in range(iters): bmesh.ops.smooth_vert(bm, verts=vs, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    inv = o.matrix_world.inverted()
    for v in bm.verts: v.co = inv @ clear_of_body(o.matrix_world @ v.co, clear)
    bm.to_mesh(o.data); bm.free()

_KD = None
def nearest_kd():
    global _KD
    if _KD is None:
        _KD = kdtree.KDTree(len(P))
        for i, p in enumerate(P): _KD.insert(p, i)
        _KD.balance()
    return _KD

def pin_rows(o, nrows):
    """vertex group 'pin' on the vertices of the first nrows rings (sliced surfaces are built top ring first)"""
    n = o["ring_n"]; zs = sorted({round(v.co.z, 5) for v in o.data.vertices}, reverse=True)[:nrows]
    g = o.vertex_groups.new(name="pin"); g.add([v.index for v in o.data.vertices if round(v.co.z, 5) in zs], 1.0, "REPLACE")

def pin_where(o, f):
    g = o.vertex_groups.get("pin") or o.vertex_groups.new(name="pin")
    g.add([v.index for v in o.data.vertices if f(o.matrix_world @ v.co)], 1.0, "REPLACE")

COLLIDERS = []
def collider(o, outer=0.006, inner=0.02):
    if not any(m.type == "COLLISION" for m in o.modifiers): o.modifiers.new("col", "COLLISION")
    o.collision.use = True; o.collision.thickness_outer = outer; o.collision.thickness_inner = inner; o.collision.cloth_friction = 5
    if o not in COLLIDERS: COLLIDERS.append(o)

def simulate(o, mass=0.3, bend=0.3, frames=80, smooth=3, shrink=0.0, self_col=False):
    for x in bpy.data.objects:
        x.hide_viewport = x.type == "MESH" and x is not o and x not in COLLIDERS
    m = o.modifiers.new("cloth", "CLOTH"); s = m.settings
    s.quality = 8; s.mass = mass; s.tension_stiffness = s.compression_stiffness = 20; s.bending_stiffness = bend; s.air_damping = 2
    if o.vertex_groups.get("pin"): s.vertex_group_mass = "pin"
    if shrink: s.shrink_min = shrink
    m.collision_settings.distance_min = 0.005; m.collision_settings.use_self_collision = self_col
    m.point_cache.frame_start = 1; m.point_cache.frame_end = frames; sc.frame_start, sc.frame_end = 1, frames
    for f in range(1, frames + 1): sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me; sc.frame_set(1)
    bm = bmesh.new(); bm.from_mesh(me)
    for _ in range(smooth): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    for x in bpy.data.objects: x.hide_viewport = False

# ---------- skin weights: copied from the nearest body vertices, with fixes so long cloth doesn't tear between the legs ----------
def weights_from_body(o, fix=None, k=6):
    for g in list(o.vertex_groups):
        if g.name != "pin": o.vertex_groups.remove(g)
    kd = nearest_kd(); Gs = {}
    for v in o.data.vertices:
        p = o.matrix_world @ v.co; acc = {}
        for (co, i, d) in kd.find_n(p, k):
            w0 = 1.0 / (d + 0.01)
            for g, w in W[i].items(): acc[g] = acc.get(g, 0) + w * w0
        if fix: acc = fix(p, acc)
        s = sum(acc.values()) or 1
        for g, w in acc.items():
            if w / s > 0.01: Gs.setdefault(g, []).append((v.index, w / s))
    for g in list(o.vertex_groups): o.vertex_groups.remove(g)
    for g, lst in Gs.items():
        vg = o.vertex_groups.new(name=g)
        for i, w in lst: vg.add([i], w, "REPLACE")
    if not any(m.type == "ARMATURE" for m in o.modifiers): mo = o.modifiers.new("rig", "ARMATURE"); mo.object = rig
    mw = o.matrix_world.copy(); o.parent = rig; o.matrix_world = mw

def skirt_fix(ztop, zbot):
    def f(p, acc):   # the trunk carries the skirt; the legs pull its lower part, blended across front and back
        t = min(1, max(0, (ztop - p.z) / max(0.05, ztop - zbot))); legs = 0.75 * t ** 0.7
        q = min(1, max(0, 0.5 + p.x / 0.22)); wl = q * q * (3 - 2 * q)
        knee = max(0.0, (L["knee"] + 0.05 - p.z) / 0.3) * 0.35 if p.z < L["knee"] + 0.05 else 0
        out = {"Hips": 1 - legs, "LeftUpLeg": legs * wl * (1 - knee), "RightUpLeg": legs * (1 - wl) * (1 - knee), "LeftLeg": legs * wl * knee, "RightLeg": legs * (1 - wl) * knee}
        up = sum(w for g, w in acc.items() if g in ("LowerBack", "Spine", "Spine1")); tot = sum(acc.values()) or 1
        if p.z > L["waist"] - 0.06 and up > 0: out["LowerBack"] = (1 - legs) * up / tot; out["Hips"] -= out["LowerBack"]
        return out
    return f

def cloak_fix(p, acc):   # cloaks follow the trunk; over the arms they follow them partly
    out = {}
    for g, w in acc.items():
        if g in ARMS:
            arm = "LeftArm" if g.startswith("L") else "RightArm"; out[arm] = out.get(arm, 0) + 0.85 * w; out["Spine1"] = out.get("Spine1", 0) + 0.15 * w; continue
        if g in ("LeftShoulder", "RightShoulder"): out[g] = out.get(g, 0) + 0.5 * w; out["Spine1"] = out.get("Spine1", 0) + 0.5 * w; continue
        if g in LEGS or g in FEET: g = "Hips"
        out[g] = out.get(g, 0) + w
    if p.z < L["waist"]:   # below the waist the cloak hangs from the hips (not dragged by the legs)
        tot = sum(out.values()) or 1; t = min(1, (L["waist"] - p.z) / 0.3); out = {g: w * (1 - t) for g, w in out.items()}; out["Hips"] = out.get("Hips", 0) + tot * t
    return out

def head_fix(p, acc):   # headwear follows the head (and the neck below it)
    out = {}
    for g, w in acc.items():
        g2 = g if g in HEADN or g in ("Spine1", "LeftShoulder", "RightShoulder") else ("Spine1" if g in ARMS or g in ("Spine", "LowerBack") else "Head")
        out[g2] = out.get(g2, 0) + w
    return out

# ---------- textures (greyscale, near white: the colour of each garment is set per person in the page) ----------
def _fftnoise(size, rng, sx, sy):
    from numpy.fft import fft2, ifft2
    f = np.fft.fftfreq(size); FX, FY = np.meshgrid(f, f)
    a = np.real(ifft2(fft2(rng.normal(0, 1, (size, size))) * np.exp(-(FX ** 2 * sx + FY ** 2 * sy)))); return a / (a.std() + 1e-9)
def cloth_tex(name, kind, size=256, seed=1):
    rng = np.random.default_rng(seed); x, y = np.meshgrid(np.arange(size), np.arange(size))
    low = _fftnoise(size, rng, 900, 900); ws = _fftnoise(size, rng, 4000, 40); wp = _fftnoise(size, rng, 40, 4000)
    # (kept subtle: the texture is read as sRGB, so near-white differences grow about 2.2 times in the light)
    if kind == "wool":    # 2/2 twill (the commonest London wool weave), fulled and a little fuzzy
        tw = ((x + y) // 2) % 4 < 2; v = 0.93 + 0.018 * low + 0.01 * (ws + wp) + 0.014 * (tw - 0.5)
    elif kind == "linen":   # tabby, slubby yarn
        tb = (x + y) % 2; v = 0.95 + 0.012 * low + 0.018 * (ws + wp) * 0.5 + 0.012 * (tb - 0.5)
    elif kind == "leather":
        v = 0.9 + 0.03 * low + 0.015 * _fftnoise(size, rng, 300, 300)
    elif kind == "hair":   # strands along v (the texture's vertical)
        st = _fftnoise(size, rng, 9000, 2); v = 0.9 + 0.07 * st + 0.015 * low
    else: v = np.ones((size, size))
    img = bpy.data.images.new(name, size, size); px = np.ones((size, size, 4), np.float32)
    for c in range(3): px[..., c] = np.clip(v, 0, 1)
    img.pixels = px.ravel(); img.pack(); return img

MATS = {}
def material(name, kind, rough=0.92, metal=0.0, color=(1, 1, 1)):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    if kind == "straw": kind = "linen"
    if kind == "tawed": kind = "leather"
    if kind in ("wool", "linen", "leather", "hair"):
        t = m.node_tree.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.get("tex_" + kind) or cloth_tex("tex_" + kind, kind, seed=len(MATS) + 3)
        m.node_tree.links.new(t.outputs["Color"], b.inputs["Base Color"])
    m.use_backface_culling = False; MATS[name] = m; return m

def setmat(o, m): o.data.materials.clear(); o.data.materials.append(m)

def grid_uv(o, su=0.25, sv=0.25):
    """texture coordinates for a sliced surface: around (arc length) and down (height), in units of su / sv metres per texture tile"""
    me = o.data
    if not me.uv_layers: me.uv_layers.new(name="UVMap")
    uv = me.uv_layers.active
    c = Vector((0, J["Hips"].y, 0))
    for poly in me.polygons:
        angs = [math.atan2(me.vertices[me.loops[li].vertex_index].co.y - c.y, me.vertices[me.loops[li].vertex_index].co.x) for li in poly.loop_indices]
        a0 = angs[0]
        for li, a in zip(poly.loop_indices, angs):
            a = a0 + (a - a0 + math.pi) % (2 * math.pi) - math.pi; co = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = (a * 0.2 / su, co.z / sv)
