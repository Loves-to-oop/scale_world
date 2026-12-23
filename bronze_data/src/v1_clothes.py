# Dress the MakeHuman villager (body.blend) in clothes reconstructed for southern Britain c. 900 BC (evidence: lifeways_dossier.md s.3):
#  linen shift (Must Farm: all cloth flax plain weave, undyed) -- the CUT is invented (no British LBA garment survives)
#  wool cloak, undyed brown (inference: wool attested in Nordic BA; no British LBA wool cloth survives), closed by a bronze pin (pins = the LBA fastener)
#  leather belt with a bronze 'bugle-shaped' fitting (Must Farm), glass-bead necklace with amber centre (Must Farm S1), bronze bracelet
#  leather shoes: NOT KNOWN in Britain -- invented, simple wrap shoes
import bpy, bmesh, math, numpy as np
from mathutils import Vector
OUT = "/tmp/research/bronze/villager/"
bpy.ops.wm.open_mainfile(filepath=OUT + "body.blend")
sc = bpy.context.scene
rig = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]
body = [o for o in bpy.data.objects if o.name.endswith("female1605")][0]
base = bpy.data.objects["Human"]; bpy.data.objects.remove(base)   # the hidden full-detail base mesh is not used
# lower the arms from MakeHuman's A-pose to hang near the sides, and make that the rest pose (so the cloak can drape over the shoulders)
from mathutils import Matrix
dg = bpy.context.evaluated_depsgraph_get()
for side, sgn in (("Left", 1), ("Right", -1)):
    pb = rig.pose.bones[side + "Arm"]; h = pb.head.copy()
    pb.matrix = Matrix.Translation(h) @ Matrix.Rotation(math.radians(30) * sgn, 4, "Y") @ Matrix.Translation(-h) @ pb.matrix
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
for o in [o for o in bpy.data.objects if o.type == "MESH"]:
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    mats = list(o.data.materials); o.shape_key_clear() if o.data.shape_keys else None; o.data = me
    for m in [m for m in o.modifiers if m.type != "ARMATURE"]: o.modifiers.remove(m)
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode="POSE"); bpy.ops.pose.armature_apply(selected=False); bpy.ops.object.mode_set(mode="OBJECT")
J = {b.name: rig.matrix_world @ b.head_local for b in rig.data.bones}
for k in ["Hips", "LowerBack", "Spine", "Spine1", "Neck", "LeftArm", "LeftForeArm", "LeftHand", "LeftUpLeg", "LeftLeg", "LeftFoot"]: print("J", k, tuple(round(c, 3) for c in J[k]))
dg = bpy.context.evaluated_depsgraph_get()
print("ELBOWS", tuple(round(c, 3) for c in J["LeftForeArm"]), tuple(round(c, 3) for c in J["RightForeArm"]), "HANDS", tuple(round(c, 3) for c in J["LeftHand"]))
gi = {g.index: g.name for g in body.vertex_groups}
def wsum(v, names): return sum(g.weight for g in v.groups if gi[g.group] in names)
TORSO = {"Hips", "LowerBack", "Spine", "Spine1", "LeftShoulder", "RightShoulder", "LeftArm", "RightArm"}
HEADN = {"Neck", "Neck1", "Head"}; FORE = {"LeftForeArm", "RightForeArm", "LeftHand", "RightHand", "LThumb", "RThumb", "LeftFingerBase", "RightFingerBase", "LeftHandFinger1", "RightHandFinger1"}
LEGS = {"LeftUpLeg", "RightUpLeg", "LHipJoint", "RHipJoint"}
waist = J["LowerBack"].z + 0.02; ankle = J["LeftFoot"].z; knee = J["LeftLeg"].z
print("waist", waist, "knee", knee, "ankle", ankle)

def new_obj(name, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def copy_faces(src, keep, push, name):   # duplicate a subset of the body faces, pushed out along the normals (keeps the skin weights)
    o = src.copy(); o.data = src.data.copy(); o.name = name; sc.collection.objects.link(o)
    for m in list(o.modifiers):
        if m.type != "ARMATURE": o.modifiers.remove(m)
    bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table(); bm.verts.ensure_lookup_table()
    dl = bm.verts.layers.deform.active
    kill = [f for f in bm.faces if not keep(f, dl)]
    bmesh.ops.delete(bm, geom=kill, context="FACES"); bm.normal_update()
    for v in bm.verts: v.co += v.normal * push(v)
    bm.to_mesh(o.data); bm.free(); return o
def vw(v, dl, names): d = v[dl]; return sum(w for gidx, w in d.items() if gi.get(gidx) in names)
# 1. the shift's bodice: torso + upper arms to just above the elbow, neckline below the neck
def bodice_keep(f, dl): return all(vw(v, dl, HEADN) < 0.35 and vw(v, dl, FORE) < 0.25 and vw(v, dl, LEGS) < 0.3 and v.co.z > waist - 0.16 for v in f.verts)
bod = copy_faces(body, bodice_keep, lambda v: 0.009, "shift_bodice")
# hang it loose: cloth falls from the widest point above (shoulders, bust, shoulder blades) instead of following every curve of the body
_P = np.array([body.matrix_world @ v.co for v in body.data.vertices]); _ARM = np.array([wsum(v, FORE | {"LeftArm", "RightArm"}) for v in body.data.vertices]) > 0.3
_T = _P[~_ARM]; _c = np.array([J["Spine"].x, J["Spine"].y])
_d = _T[:, :2] - _c; _a = np.arctan2(_d[:, 1], _d[:, 0]); _r = np.hypot(_d[:, 0], _d[:, 1])
dl = None
for v in bod.data.vertices:
    if wsum(v, FORE | {"LeftArm", "RightArm"}) > 0.45: v.co += v.normal * 0.008; continue   # sleeves: a little looser
    p = v.co; d = np.array([p.x, p.y]) - _c; ang = math.atan2(d[1], d[0]); r = math.hypot(*d)
    m = (_T[:, 2] >= p.z - 0.01) & (_T[:, 2] <= p.z + 0.32) & (np.abs((_a - ang + np.pi) % (2 * np.pi) - np.pi) < 0.22) & (_T[:, 2] < J["Neck"].z - 0.03)
    if not m.any(): continue
    env = float(_r[m].max()) + 0.018
    if env > r: k = env / max(r, 1e-3); v.co.x = _c[0] + d[0] * k; v.co.y = _c[1] + d[1] * k

# 2. the skirt: a tube from below the waist to the ankle, shaped around the body, then let fall under gravity (cloth simulation)
P = np.array([body.matrix_world @ v.co for v in body.data.vertices]); ARM = np.array([wsum(v, FORE | {"LeftArm", "RightArm"}) for v in body.data.vertices]) > 0.2
NS, NR = 40, 22; ztop, zbot = waist + 0.015, ankle + 0.035
cx, cy = J["Hips"].x, J["Hips"].y
def extent(z, ang):   # the body's distance from the centre line in direction ang, around height z (legs and torso, not arms)
    m = (abs(P[:, 2] - z) < 0.035) & ~ARM
    if not m.any(): return 0.1
    d = P[m, :2] - [cx, cy]; a = np.arctan2(d[:, 1], d[:, 0]); r = np.hypot(d[:, 0], d[:, 1])
    s = np.abs((a - ang + np.pi) % (2 * np.pi) - np.pi) < 0.35
    return float(r[s].max()) if s.any() else 0.1
def extent_all(z, ang):   # as extent(), arms included
    m = np.abs(P[:, 2] - z) < 0.03
    d = P[m, :2] - [cx, cy]; a = np.arctan2(d[:, 1], d[:, 0]); r = np.hypot(d[:, 0], d[:, 1])
    s = np.abs((a - ang + np.pi) % (2 * np.pi) - np.pi) < 0.3
    return float(r[s].max()) if s.any() else 0.1
def skirt_r(z, ang):
    t = min(1.0, max(0.0, (ztop - z) / (ztop - zbot)))
    return max(extent(z, ang) + 0.022, (extent(ztop, ang) + 0.02) + 0.24 * t ** 1.2)   # a gentle A-line: the hem about 1 m round more than the hips
bm = bmesh.new(); rings = []
for j in range(NR):
    t = j / (NR - 1); z = ztop + (zbot - ztop) * t; ring = []
    for i in range(NS):
        ang = 2 * math.pi * i / NS
        r = skirt_r(z, ang)   # a gentle A-line: the hem about 1.15 m round more than the hips
        ring.append(bm.verts.new((cx + r * math.cos(ang), cy + r * math.sin(ang), z)))
    rings.append(ring)
for j in range(NR - 1):
    for i in range(NS): bm.faces.new((rings[j][i], rings[j][(i + 1) % NS], rings[j + 1][(i + 1) % NS], rings[j + 1][i]))
skirt = new_obj("shift_skirt", bm)
pin = skirt.vertex_groups.new(name="pin"); pin.add(list(range(NS)), 1.0, "REPLACE")
# 3. the cloak: a wool rectangle laid over the shoulders from the front of one shoulder round the back of the neck to the other,
#    hanging down the back to mid-calf (pinned at the chest with a bronze pin; the shape is invented)
yb = float(P[(P[:, 2] > J["Spine"].z) & (P[:, 2] < J["Neck"].z) & ~ARM][:, 1].max())   # the back of the body
CW, CH = 28, 22; ctop = J["Neck"].z - 0.01; cbot = J["LeftLeg"].z - 0.12
HEADW = np.array([wsum(v, HEADN) for v in body.data.vertices]) > 0.6
def surf(x, y):   # the top of the body (shoulders, trapezius) under a point
    m = (np.hypot(P[:, 0] - x, P[:, 1] - y) < 0.03) & ~HEADW & (P[:, 2] > J["Spine1"].z)
    return float(P[m, 2].max()) if m.any() else J["LeftArm"].z
arc = []
for i in range(CW):
    u = i / (CW - 1); ang = math.radians(-94 + 188 * u)   # 0 = straight back; the ends lie on the front of the shoulders
    x, y = 0.19 * math.sin(ang), J["Neck"].y + 0.03 + 0.10 * math.cos(ang)
    arc.append(Vector((x, y, surf(x, y) + 0.03)))
bm = bmesh.new(); grid = []
for j in range(CH):
    t = j / (CH - 1); row = []
    for i in range(CW):
        u = i / (CW - 1); a0 = arc[i]
        zz = ctop - 0.03 - (ctop - cbot) * t; phi = (u - 0.5) * math.radians(196)   # wrapped round the back and over the arms: 0 = straight behind
        ang = math.pi / 2 + phi
        Rb = max(extent_all(zz, ang) + (0.05 if t < 0.2 else 0.035), skirt_r(zz, ang) + 0.04 if zz < ztop else 0.0)
        p = Vector((cx + Rb * math.cos(ang), cy + Rb * math.sin(ang), zz)) if j else a0
        row.append(bm.verts.new(p))
    grid.append(row)
for j in range(CH - 1):
    for i in range(CW - 1): bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
cloak = new_obj("cloak", bm)
cp = cloak.vertex_groups.new(name="pin"); cp.add(list(range(2 * CW)), 1.0, "REPLACE")
sc.collection.objects.link(bpy.data.objects.new("dummy", None)) if False else None
# cloth simulation: the body (and the bodice, for the cloak) as colliders
for o in (body, bod):
    c = o.modifiers.new("col", "COLLISION"); o.collision.use = True; o.collision.thickness_outer = 0.006; o.collision.cloth_friction = 5; print("COLUSE", o.name, o.collision.use, [m.type for m in o.modifiers])
def cloth(o, mass, bend):
    m = o.modifiers.new("cloth", "CLOTH"); s = m.settings
    s.quality = 10; s.mass = mass; s.tension_stiffness = s.compression_stiffness = 20; s.bending_stiffness = bend; s.vertex_group_mass = "pin"
    s.air_damping = 2; m.collision_settings.distance_min = 0.006; m.collision_settings.use_self_collision = False
    m.point_cache.frame_start = 1; m.point_cache.frame_end = 90
def simulate(o):
    for f in range(1, 91): sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me; sc.frame_set(1)
    bm = bmesh.new(); bm.from_mesh(me); pins = set(range(len(me.vertices))) if False else None
    for _ in range(4): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary or v.co.z < ztop - 0.05], factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
sc.frame_start, sc.frame_end = 1, 90
cloak.hide_viewport = True; cloth(skirt, 0.25, 0.3); simulate(skirt); cloak.hide_viewport = False
c = skirt.modifiers.new("col", "COLLISION"); skirt.collision.use = True; skirt.collision.thickness_outer = 0.015; skirt.collision.thickness_inner = 0.05
import numpy as _n
def bb(o): A=_n.array([v.co for v in o.data.vertices]); return [tuple(_n.round(A.min(0),3)), tuple(_n.round(A.max(0),3))]
print('CLOAK0', bb(cloak), 'SKIRT', bb(skirt), 'yb', yb)
cloth(cloak, 0.4, 0.25); simulate(cloak)
print('CLOAK1', bb(cloak))
skirt.modifiers.clear()
for o in (body, bod):
    for m in [m for m in o.modifiers if m.type == "COLLISION"]: o.modifiers.remove(m)
sc.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=OUT + "dressed_raw.blend")
for o in (bod, skirt, cloak):
    for p in o.data.polygons: p.use_smooth = True
print("DONE", {o.name: len(o.data.polygons) for o in (bod, skirt, cloak)})
