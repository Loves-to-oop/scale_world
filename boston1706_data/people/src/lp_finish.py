# (Boston 1706 copy of london_data/people/src/lp_finish.py: women's forearms kept.) Finish a dressed body: join each garment's pieces, skin weights, materials (near-white cloth, dyed per person in the page), the body
# trimmed to what no outfit covers (head, neck, hands), textures shrunk, saved for retargeting. Usage: Blender -b --python lp_finish.py -- NAME SEX
import bpy, bmesh, sys, os, math, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lp_lib as lp
args = sys.argv[sys.argv.index("--") + 1:]; NAME, SEX = args[0], args[1]; OUT = "/tmp/research/boston_people/"
lp.setup(OUT + NAME + "_dressed_raw.blend", {"m": "male", "f": "female", "b": "male", "g": "female"}[SEX])
J, L, P = lp.J, lp.L, lp.P; body = lp.body
for o in list(bpy.data.objects):
    for m in [m for m in o.modifiers if m.type in ("COLLISION", "CLOTH")]: o.modifiers.remove(m)
# hair from MakeHuman (when a body was made with one) is not used: hair is shaped per period in lp_dress.py
for o in [o for o in bpy.data.objects if o.type == "MESH" and o.name.startswith("Human.") and any(h in o.name for h in ("bob", "short", "long", "ponytail", "afro"))]: bpy.data.objects.remove(o)
groups = {}
for o in [o for o in bpy.data.objects if o.type == "MESH" and "garment" in o.keys()]: groups.setdefault(o["garment"], []).append(o)
for key, objs in groups.items():
    for o in objs:
        f = o["fix"]
        if f == "skirt": lp.weights_from_body(o, lp.skirt_fix(o["ztop"], o["zbot"]), 8)
        elif f == "cloak": lp.weights_from_body(o, lp.cloak_fix, 8)
        elif f == "head": lp.weights_from_body(o, lp.head_fix, 6)
        elif f == "body": lp.weights_from_body(o, None, 4)
        else:   # copied from the body: its own weights already; just attach to the rig
            if not any(m.type == "ARMATURE" for m in o.modifiers): mo = o.modifiers.new("rig", "ARMATURE"); mo.object = lp.rig
            mw = o.matrix_world.copy(); o.parent = lp.rig; o.matrix_world = mw
        if f != "copy" or not o.data.uv_layers or o.name.endswith("_skirt"):
            if o.data.uv_layers:
                while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
            lp.grid_uv(o, 0.12 if o["mat"] == "hair" else 0.25, 0.12 if o["mat"] == "hair" else 0.25)
        for p in o.data.polygons: p.use_smooth = True
    m = lp.material(key, objs[0]["mat"], rough={"wool": 0.95, "linen": 0.9, "leather": 0.7, "hair": 0.6, "metal": 0.35}.get(objs[0]["mat"], 0.9), metal=0.8 if objs[0]["mat"] == "metal" else 0.0)
    for o in objs: lp.setmat(o, m)
    if len(objs) > 1:   # one mesh per garment
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs: o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join()
    objs[0].name = key; objs[0].data.name = key
# the body: only what no outfit covers (head, neck, hands); the rest is always under clothes, shoes or hose
bm = bmesh.new(); bm.from_mesh(body.data); bm.verts.ensure_lookup_table()
nk = J["Neck"]; nsel = lp.mask({"Neck", "Neck1"}, 0.6) & (np.abs(P[:, 2] - nk.z) < 0.03)
nr = float(np.median(np.hypot(P[nsel, 0] - nk.x, P[nsel, 1] - nk.y))) if nsel.any() else 0.055
def show(i):   # the head, the neck above the necklines, the hands below the cuffs (found by position: the shoulders carry neck weights too)
    p = P[i]
    return lp.wsum(i, {"Head"}) > 0.05 or (p[2] > nk.z - 0.045 and math.hypot(p[0] - nk.x, p[1] - nk.y) < nr + 0.03) or lp.armt(i) > (0.2 if SEX in ("f", "g") else 0.9)   # women's gowns of 1706 have sleeves to the elbow
gone = [f for f in bm.faces if not any(show(v.index) for v in f.verts)]
bmesh.ops.delete(bm, geom=gone, context="FACES"); bm.to_mesh(body.data); bm.free(); print("body faces removed", len(gone))
for img in bpy.data.images:
    if img.filepath.startswith("//") and "/Users/" in img.filepath: img.filepath = "/Users/" + img.filepath.split("/Users/", 1)[1]; img.reload()
    if img.size[0] > 1024: img.scale(1024, 1024)
    nm = img.name.lower()
    if "eyebrow" in nm and img.size[0] > 256: img.scale(256, 256)
    elif "eye" in nm and "eyebrow" not in nm and img.size[0] > 128: img.scale(128, 128)
    if img.size[0] and not img.packed_file:
        try: img.pack()
        except Exception as e: print("PACK?", img.name, e)
# skin and eyes are solid (MakeHuman marks every material alpha-blended): opaque, so the textures export as JPEG
for o in [o for o in bpy.data.objects if o.type == "MESH" and o.name.startswith("Human.") and "eyebrow" not in o.name]:
    for m in o.data.materials:
        if not m or not m.use_nodes: continue
        b = next((n for n in m.node_tree.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled"), None)
        if b:
            for l in list(b.inputs["Alpha"].links): m.node_tree.links.remove(l)
            b.inputs["Alpha"].default_value = 1.0
        try: m.surface_render_method = "DITHERED"
        except Exception: pass
        m.blend_method = "OPAQUE" if hasattr(m, "blend_method") else None
        for n in m.node_tree.nodes:
            if n.bl_idname == "ShaderNodeTexImage" and n.image: n.image.alpha_mode = "NONE"
dg = bpy.context.evaluated_depsgraph_get(); tot = 0
for o in bpy.data.objects:
    if o.type == "MESH": n = sum(len(p.vertices) - 2 for p in o.evaluated_get(dg).to_mesh().polygons); tot += n; print("MESH", o.name, n)
print("TRIS total", tot)
bpy.ops.wm.save_as_mainfile(filepath=OUT + NAME + ".blend")
