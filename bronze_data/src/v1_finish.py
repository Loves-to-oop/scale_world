# Finish the villager: belt, shoes, ornaments, materials, skin weights, trimmed body, GLB.  Evidence notes: see v1_clothes.py header.
import bpy, bmesh, math, numpy as np
from mathutils import Vector, Matrix, kdtree
OUT = "/tmp/research/bronze/villager/"
bpy.ops.wm.open_mainfile(filepath=OUT + "dressed_raw.blend"); sc = bpy.context.scene
rig = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]
body = [o for o in bpy.data.objects if o.name.endswith("female1605")][0]
hair = [o for o in bpy.data.objects if "braid01" in o.name][0]
bod, skirt, cloak = bpy.data.objects["shift_bodice"], bpy.data.objects["shift_skirt"], bpy.data.objects["cloak"]
J = {b.name: rig.matrix_world @ b.head_local for b in rig.data.bones}
gi = {g.index: g.name for g in body.vertex_groups}
P = np.array([v.co[:] for v in body.data.vertices])
W = {}   # body weights per vertex: {group: w}
for v in body.data.vertices: W[v.index] = {gi[g.group]: g.weight for g in v.groups if gi[g.group] in rig.data.bones}
waist = J["LowerBack"].z + 0.02; ankle = J["LeftFoot"].z
HEADN = {"Neck", "Neck1", "Head"}; FORE = {"LeftForeArm", "RightForeArm", "LeftHand", "RightHand", "LThumb", "RThumb", "LeftFingerBase", "RightFingerBase", "LeftHandFinger1", "RightHandFinger1"}
ARMS = FORE | {"LeftArm", "RightArm"}
def wsum(i, names): return sum(w for g, w in W[i].items() if g in names)
def link(name, me): o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def from_bm(name, bm): me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return link(name, me)
def extent(z, ang, cx=0.0, cy=J["Hips"].y, band=0.03, excl=ARMS):
    m = (np.abs(P[:, 2] - z) < band) & np.array([wsum(i, excl) < 0.2 for i in range(len(P))])
    d = P[m, :2] - [cx, cy]; a = np.arctan2(d[:, 1], d[:, 0]); r = np.hypot(d[:, 0], d[:, 1])
    s = np.abs((a - ang + np.pi) % (2 * np.pi) - np.pi) < 0.3
    return float(r[s].max()) if s.any() else 0.1
# --- belt: a leather band over the join of bodice and skirt, with a bronze 'bugle-shaped' fitting at the front (Must Farm)
SK = np.array([v.co[:] for v in skirt.data.vertices])
bm = bmesh.new(); NB = 28; zb = [waist - 0.005, waist + 0.03]; rings = []
for z in zb:
    ring = []
    for i in range(NB):
        ang = 2 * math.pi * i / NB; m = np.abs(SK[:, 2] - z) < 0.04
        d = SK[m, :2] - [0, J["Hips"].y]; a = np.arctan2(d[:, 1], d[:, 0]); r = np.hypot(d[:, 0], d[:, 1]); s = np.abs((a - ang + np.pi) % (2 * np.pi) - np.pi) < 0.3
        rr = max(float(r[s].max()) if s.any() else 0.15, extent(z, ang)) + 0.006
        ring.append(bm.verts.new((rr * math.cos(ang), J["Hips"].y + rr * math.sin(ang), z)))
    rings.append(ring)
for i in range(NB): bm.faces.new((rings[0][i], rings[0][(i + 1) % NB], rings[1][(i + 1) % NB], rings[1][i]))
belt = from_bm("belt", bm)
front_r = extent(waist + 0.012, -math.pi / 2) + 0.012
bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=0.006, radius2=0.012, depth=0.045)
for v in bm.verts: v.co = Vector((v.co.z, v.co.y, v.co.x)) + Vector((0.03, J["Hips"].y - front_r, waist + 0.012))
fitting = from_bm("bronze_fitting", bm)
# --- shoes (NOT KNOWN for LBA Britain: simple leather wrap shoes, invented) and the feet they cover
FEET = {"LeftFoot", "RightFoot", "LeftToeBase", "RightToeBase"}
def copy_faces(src, keep, push, name):
    me = src.data.copy(); o = link(name, me)
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f)], context="FACES"); bm.normal_update()
    for v in bm.verts: v.co += v.normal * push
    bm.to_mesh(me); bm.free(); return o
shoes = copy_faces(body, lambda f: all(wsum(v.index, FEET) > 0.3 and v.co.z < ankle + 0.035 for v in f.verts), 0.004, "shoes")
# --- necklace: blue/green/turquoise glass beads either side of an amber + shale + siltstone centrepiece (Must Farm Structure 1)
NK = J["Neck"]; beads = []
SURF = np.vstack([P[[wsum(i, ARMS | {"Head"}) < 0.2 for i in range(len(P))]], np.array([v.co[:] for v in bod.data.vertices])])
def surf_r(z, ang):
    m = np.abs(SURF[:, 2] - z) < 0.02; d = SURF[m, :2] - [0, NK.y]; a = np.arctan2(d[:, 1], d[:, 0]); r = np.hypot(d[:, 0], d[:, 1])
    s = np.abs((a - ang + np.pi) % (2 * np.pi) - np.pi) < 0.25
    return float(r[s].max()) if s.any() else 0.08
def nz(th): return NK.z - 0.02 - 0.085 * math.cos(th / 2) ** 4
TH = np.linspace(-math.pi, math.pi, 73); RT = np.array([surf_r(nz(t), -math.pi / 2 + t) for t in TH])
RT = np.maximum.reduce([np.roll(RT, k) for k in (-2, -1, 0, 1, 2)]); RT = np.convolve(np.r_[RT[-3:], RT, RT[:3]], np.ones(5) / 5, "same")[3:-3]   # a smooth string, never inside
def neck_pt(th):   # th = 0 at the front; the string hangs lower in front
    ang = -math.pi / 2 + th; r = float(np.interp(th, TH, RT)) + 0.004; return Vector((r * math.cos(ang), NK.y + r * math.sin(ang), nz(th)))
def bead(p, r, mat):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r)
    for v in bm.verts: v.co += p
    o = from_bm("bead_" + mat, bm); beads.append((o, mat))
# the string (twisted plant fibre, as Must Farm's thread) all round the neck
NC = 48; cord_pts = [neck_pt(-math.pi + 2 * math.pi * k / NC) for k in range(NC)]
bm = bmesh.new(); rr = 0.0012; rings = []
for k, p in enumerate(cord_pts):
    tng = (cord_pts[(k + 1) % NC] - cord_pts[k - 1]).normalized(); n1 = tng.cross(Vector((0, 0, 1))).normalized(); n2 = tng.cross(n1)
    rings.append([bm.verts.new(p + (n1 * math.cos(a) + n2 * math.sin(a)) * rr) for a in (0, 2.1, 4.2)])
for k in range(NC):
    for j in range(3): bm.faces.new((rings[k][j], rings[(k + 1) % NC][j], rings[(k + 1) % NC][(j + 1) % 3], rings[k][(j + 1) % 3]))
cord = from_bm("cord", bm)
# beads threaded at the front, touching: amber in the centre, shale and siltstone either side, then 7 glass beads each side
seq = ["glass_turq", "glass_blue", "glass_turq", "glass_turq", "glass_blue", "glass_turq", "glass_turq", "siltstone", "shale", "amber", "shale", "siltstone",
       "glass_turq", "glass_turq", "glass_blue", "glass_turq", "glass_turq", "glass_blue", "glass_turq"]
RAD = {"amber": 0.008, "shale": 0.0055, "siltstone": 0.005}
th = 0.0; ths = []
half = sum(2 * RAD.get(k, 0.0035) for k in seq) / 2
pos = -half; place = []
for k in seq: r = RAD.get(k, 0.0035); place.append((pos + r, r, k)); pos += 2 * r
L = 0.0; arc = [0.0]; fine = [neck_pt(-0.9 + 1.8 * q / 400) for q in range(401)]
for q in range(400): arc.append(arc[-1] + (fine[q + 1] - fine[q]).length)
mid = arc[200]
for s0, r, k in place:
    q = int(np.searchsorted(arc, mid + s0)); p = fine[min(q, 400)]
    out = Vector((p.x, p.y - NK.y, 0)).normalized() * (r - 0.001)
    bead(p + out + Vector((0, 0, -r * 0.6)), r, k)
# --- bronze bracelet on the left wrist
w0, w1 = J["LeftForeArm"], J["LeftHand"]; ax = (w1 - w0).normalized(); c = w0.lerp(w1, 0.9)
bm = bmesh.new(); R, rr = 0.036, 0.0035
mat = ax.to_track_quat("Z", "Y").to_matrix()
segs, sides = 14, 4; ring = []
for i in range(segs):
    a = 2 * math.pi * i / segs; ring.append([bm.verts.new(c + mat @ Vector(((R + rr * math.cos(b)) * math.cos(a), (R + rr * math.cos(b)) * math.sin(a), rr * math.sin(b)))) for b in [2 * math.pi * j / sides for j in range(sides)]])
for i in range(segs):
    for j in range(sides): bm.faces.new((ring[i][j], ring[(i + 1) % segs][j], ring[(i + 1) % segs][(j + 1) % sides], ring[i][(j + 1) % sides]))
bracelet = from_bm("bronze_bracelet", bm)
# --- bronze pin closing the cloak at the front of the right shoulder (pins are the LBA dress fastener; this plain type is a choice)
CL = np.array([v.co[:] for v in cloak.data.vertices]); corner = Vector(CL[0])   # vertex 0 = the cloak's right-front corner (pinned)
bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.0015, radius2=0.0025, depth=0.11)
bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.009, radius2=0.009, depth=0.004, matrix=Matrix.Translation((0, 0, 0.056)))
tilt = Matrix.Rotation(math.radians(70), 4, "Y") @ Matrix.Rotation(math.radians(20), 4, "X")
for v in bm.verts: v.co = corner + Vector((0.025, -0.02, -0.02)) + (tilt @ v.co)
pin = from_bm("bronze_pin", bm)
# --- the body under the clothes is never seen: delete it (fewer triangles, no skin poking through)
bm = bmesh.new(); bm.from_mesh(body.data); bm.verts.ensure_lookup_table()
BOD = np.array([v.co[:] for v in bod.data.vertices]); kd = kdtree.KDTree(len(BOD))
for i, p in enumerate(BOD): kd.insert(p, i)
kd.balance()
def hidden(f):
    c = f.calc_center_median()
    if all(wsum(v.index, FEET) > 0.3 and v.co.z < ankle + 0.03 for v in f.verts): return True            # in the shoes
    if c.z > ankle + 0.14 and c.z < waist and all(wsum(v.index, ARMS) < 0.1 for v in f.verts): return True   # under the skirt
    return all(kd.find(v.co)[2] < 0.0095 for v in f.verts)                                                # under the bodice
gone = [f for f in bm.faces if hidden(f)]; bmesh.ops.delete(bm, geom=gone, context="FACES"); bm.to_mesh(body.data); bm.free()
print("body faces removed", len(gone))
# --- hair: fewer triangles (Quest)
HJ = J["Head"]; eyes = [o for o in bpy.data.objects if o.name.endswith("low-poly")][0]
ez = max((eyes.matrix_world @ v.co).z for v in eyes.data.vertices); efront = min((eyes.matrix_world @ v.co).y for v in eyes.data.vertices)
bm = bmesh.new(); bm.from_mesh(hair.data)
fringe = [f_ for f_ in bm.faces if any(v.co.y < efront + 0.06 and v.co.z < ez + 0.11 for v in f_.verts)]
bmesh.ops.delete(bm, geom=fringe, context="FACES"); bm.to_mesh(hair.data); bm.free(); print("fringe faces removed", len(fringe))
skin_img = None
for n in body.data.materials[0].node_tree.nodes:
    if n.bl_idname == "ShaderNodeTexImage" and n.image: skin_img = n.image
if skin_img.filepath.startswith("//") and "/Users/" in skin_img.filepath: skin_img.filepath = "/Users/" + skin_img.filepath.split("/Users/", 1)[1]; skin_img.reload()
W_, H_ = skin_img.size; px = np.array(skin_img.pixels[:], dtype=np.float32).reshape(H_, W_, 4)
hc = HJ; uvl = body.data.uv_layers.active.data
def scalp(p):   # above a hairline: high at the brow, lower round the back of the head
    d = p - hc; front = -d.y / (math.hypot(d.x, d.y) + 1e-6)
    fp = max(0.0, front); return p.z > ez + 0.05 * fp - 0.035 * (1 - fp) - 0.06 * max(0.0, -front) and not (abs(d.x) > 0.06 and fp > 0.55 and p.z < ez + 0.03)
headw = {v.index: sum(g.weight for g in v.groups if gi[g.group] in ("Head",)) for v in body.data.vertices}
def wsum_v(p): return True
mask = np.zeros((H_, W_), bool); yy, xx = np.mgrid[0:H_, 0:W_]
for poly in body.data.polygons:
    vs = [body.data.vertices[i] for i in poly.vertices]
    if not all(headw[v.index] > 0.3 for v in vs) or not all(scalp(v.co) for v in vs): continue
    uv = np.array([uvl[li].uv[:] for li in poly.loop_indices]) * [W_, H_]
    for k in range(1, len(uv) - 1):
        a, b, c = uv[0], uv[k], uv[k + 1]; x0, x1 = int(min(a[0], b[0], c[0])) - 1, int(max(a[0], b[0], c[0])) + 2; y0, y1 = int(min(a[1], b[1], c[1])) - 1, int(max(a[1], b[1], c[1])) + 2
        X, Y = xx[y0:y1, x0:x1] + 0.5, yy[y0:y1, x0:x1] + 0.5
        def s(p, q): return (q[0] - p[0]) * (Y - p[1]) - (q[1] - p[1]) * (X - p[0])
        e1, e2, e3 = s(a, b), s(b, c), s(c, a); m = ((e1 >= 0) & (e2 >= 0) & (e3 >= 0)) | ((e1 <= 0) & (e2 <= 0) & (e3 <= 0))
        mask[y0:y1, x0:x1] |= m
def dilate(m, n):
    for _ in range(n): m = m | np.roll(m, 1, 0) | np.roll(m, -1, 0) | np.roll(m, 1, 1) | np.roll(m, -1, 1)
    return m
def boxblur(a, r):
    for ax in (0, 1):
        c = np.cumsum(np.pad(a, [(r + 1, r) if i == ax else (0, 0) for i in range(2)], mode="edge"), axis=ax)
        a = (np.take(c, range(2 * r + 1, c.shape[ax]), axis=ax) - np.take(c, range(0, c.shape[ax] - 2 * r - 1), axis=ax)) / (2 * r + 1)
    return a
soft = boxblur(boxblur(dilate(mask, 12).astype(np.float32), 4), 4)
hairc = np.array([0.07, 0.05, 0.035]); streak = 1 + 0.25 * np.sin(yy * 0.9 + 3 * np.sin(xx * 0.05))
for c in range(3): px[..., c] = px[..., c] * (1 - soft) + hairc[c] * streak * soft
skin_img.pixels = px.ravel(); skin_img.scale(1024, 1024); skin_img.pack(); print("scalp px", int(mask.sum()))
# --- skin weights for the new pieces: nearest body vertices, blended; skirt and cloak adjusted so legs and arms don't tear them
bkd = kdtree.KDTree(len(P))
for i, p in enumerate(P): bkd.insert(p, i)
bkd.balance()
def weights_from_body(o, fix=None, k=6):
    for g in list(o.vertex_groups): o.vertex_groups.remove(g)
    G = {}
    for v in o.data.vertices:
        acc = {}
        for (co, i, d) in bkd.find_n(o.matrix_world @ v.co, k):
            w0 = 1.0 / (d + 0.01)
            for g, w in W[i].items(): acc[g] = acc.get(g, 0) + w * w0
        if fix: acc = fix(o.matrix_world @ v.co, acc)
        s = sum(acc.values()) or 1
        for g, w in acc.items():
            if w / s > 0.01: G.setdefault(g, []).append((v.index, w / s))
    for g, lst in G.items():
        vg = o.vertex_groups.new(name=g)
        for i, w in lst: vg.add([i], w, "REPLACE")
def skirt_fix(p, acc):   # the trunk carries the skirt; the legs pull its lower part, blended smoothly across the front and back (no tearing)
    t = min(1, max(0, (waist - p.z) / (waist - ankle))); legs = 0.7 * t ** 0.7
    q = min(1, max(0, 0.5 + p.x / 0.22)); wl = q * q * (3 - 2 * q); out = {"Hips": 1 - legs, "LeftUpLeg": legs * wl, "RightUpLeg": legs * (1 - wl)}
    up = sum(w for g, w in acc.items() if g in ("LowerBack", "Spine", "Spine1")); tot = sum(acc.values()) or 1
    if p.z > waist - 0.06 and up > 0: out["LowerBack"] = (1 - legs) * up / tot; out["Hips"] -= out["LowerBack"]
    return out
def cloak_fix(p, acc):   # the cloak follows the trunk; where it lies over the arms it follows them halfway
    out = {}
    for g, w in acc.items():
        if g in ARMS:
            arm = "LeftArm" if g.startswith("L") else "RightArm"; out[arm] = out.get(arm, 0) + 0.75 * w; out["Spine1"] = out.get("Spine1", 0) + 0.25 * w; continue
        if g in ("LeftShoulder", "RightShoulder"): out[g] = out.get(g, 0) + 0.5 * w; out["Spine1"] = out.get("Spine1", 0) + 0.5 * w; continue
        if g not in ("Hips", "LowerBack", "Spine", "Spine1", "Neck", "Neck1"): g = "Hips"
        out[g] = out.get(g, 0) + w
    return out
weights_from_body(skirt, skirt_fix, 8); weights_from_body(cloak, cloak_fix, 8); weights_from_body(belt, skirt_fix)
for o in (fitting, pin): weights_from_body(o, cloak_fix if o is pin else skirt_fix, 3)
for o in [b for b, _ in beads] + [cord]: weights_from_body(o, lambda p, a: {"Spine1": 1.0}, 1)
weights_from_body(bracelet, lambda p, a: {"LeftHand": 0.3, "LeftForeArm": 0.7}, 1)
for o in [skirt, cloak, belt, fitting, pin, bracelet, shoes, cord] + [b for b, _ in beads]:
    if not any(m.type == "ARMATURE" for m in o.modifiers): m = o.modifiers.new("rig", "ARMATURE"); m.object = rig
    o.parent = rig
    for p in o.data.polygons: p.use_smooth = o not in [b for b, _ in beads] or True
# --- materials: undyed linen, undyed brown wool (Soay-like), leather, bronze, glass, amber, shale
def tex(name, base, var, slub, size=256, seed=1):
    rng = np.random.default_rng(seed); n = rng.normal(0, 1, (size, size))
    from numpy.fft import fft2, ifft2
    f = np.fft.fftfreq(size); FX, FY = np.meshgrid(f, f); low = np.real(ifft2(fft2(n) * np.exp(-(FX ** 2 + FY ** 2) * 900))); low /= low.std() + 1e-9
    ys = np.real(ifft2(fft2(rng.normal(0, 1, (size, size))) * np.exp(-(FX ** 2 * 4000 + FY ** 2 * 40)))); ys /= ys.std() + 1e-9   # yarn slubs along the weft
    xs = np.real(ifft2(fft2(rng.normal(0, 1, (size, size))) * np.exp(-(FX ** 2 * 40 + FY ** 2 * 4000)))); xs /= xs.std() + 1e-9
    x, y = np.meshgrid(np.arange(size), np.arange(size)); weave = 0.5 + 0.5 * np.sign(np.sin(x * math.pi / 2) * np.sin(y * math.pi / 2))
    v = 1 + var * low + slub * (ys + xs) * 0.5 + 0.035 * (weave - 0.5)
    img = bpy.data.images.new(name, size, size); px = np.ones((size, size, 4), np.float32)
    for c in range(3): px[..., c] = np.clip(base[c] * v, 0, 1)
    img.pixels = px.ravel(); img.pack(); return img
def mat(name, color, rough, metal=0.0, img=None, alpha=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    if img:
        t = m.node_tree.nodes.new("ShaderNodeTexImage"); t.image = img; m.node_tree.links.new(t.outputs["Color"], b.inputs["Base Color"])
    return m
linen = mat("linen_undyed", (0.60, 0.56, 0.47), 0.9, img=tex("linen", (0.60, 0.56, 0.47), 0.045, 0.06, seed=2))
wool = mat("wool_undyed_brown", (0.30, 0.22, 0.15), 0.95, img=tex("wool", (0.30, 0.22, 0.15), 0.08, 0.07, seed=3))
leather = mat("leather", (0.20, 0.14, 0.09), 0.85, img=tex("leather", (0.22, 0.13, 0.07), 0.12, 0.0, seed=4))
bronze = mat("bronze", (0.80, 0.55, 0.30), 0.35, 1.0)
M = {"glass_turq": mat("glass_turquoise", (0.10, 0.55, 0.55), 0.15), "glass_blue": mat("glass_blue", (0.05, 0.18, 0.55), 0.15),
     "amber": mat("amber", (0.75, 0.35, 0.05), 0.2), "shale": mat("kimmeridge_shale", (0.03, 0.03, 0.03), 0.3), "siltstone": mat("siltstone", (0.15, 0.14, 0.13), 0.6)}
def setmat(o, m): o.data.materials.clear(); o.data.materials.append(m)
for o in (bod, skirt): setmat(o, linen)
setmat(cloak, wool); setmat(belt, leather); setmat(shoes, leather)
for o in (fitting, pin, bracelet): setmat(o, bronze)
for o, k in beads: setmat(o, M[k])
setmat(cord, mat("flax_cord", (0.35, 0.30, 0.22), 0.9))
# UVs for the skirt and cloak from their grid layout (metres of cloth / 0.25 m per tile)
def grid_uv(o, ncols, colw, rowh, wrap):
    me = o.data; uv = me.uv_layers.new(name="UVMap") if not me.uv_layers else me.uv_layers[0]
    for poly in me.polygons:
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index; i, j = vi % ncols, vi // ncols
            if wrap and i == 0 and any(me.loops[l].vertex_index % ncols == ncols - 1 for l in poly.loop_indices): i = ncols
            uv.data[li].uv = (i * colw / 0.25, -j * rowh / 0.25)
grid_uv(skirt, 40, 1.9 / 40, 0.8 / 21, True); grid_uv(cloak, 28, 0.9 / 27, 1.0 / 21, False)
for o in (belt, shoes, fitting, pin, bracelet, cord) + tuple(b for b, _ in beads):
    if not o.data.uv_layers: o.data.uv_layers.new(name="UVMap")
for m_ in (linen, wool): m_.use_backface_culling = False
for img in bpy.data.images:
    if img.filepath.startswith("//") and "/Users/" in img.filepath:
        img.filepath = "/Users/" + img.filepath.split("/Users/", 1)[1]; img.reload()
        tgt = 512 if "eye" in img.name and "brow" not in img.name else 1024
        if img.size[0] > tgt: img.scale(tgt, tgt)
        img.pack()
for o in [cloak, pin, fitting, bracelet, cord] + [b for b, _ in beads]: bpy.data.objects.remove(o)
bpy.ops.wm.save_as_mainfile(filepath=OUT + "villager.blend")
# export
for o in bpy.data.objects: o.select_set(False)
bpy.ops.export_scene.gltf(filepath=OUT + "villager.glb", export_format="GLB", export_apply=True, export_skins=True, export_animations=False, export_yup=True)
import os; dg = bpy.context.evaluated_depsgraph_get(); tot = 0
for o in bpy.data.objects:
    if o.type == "MESH" and o.name != "Human":
        n = sum(len(p.vertices) - 2 for p in o.evaluated_get(dg).to_mesh().polygons); tot += n
print("TRIS total", tot, "GLB KB", os.path.getsize(OUT + "villager.glb") // 1024)
