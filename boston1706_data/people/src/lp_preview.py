# Render a dressed figure with a chosen set of garments, each given a trial colour. Usage:
#   Blender -b --python lp_preview.py -- file.blend out_prefix 'name:hex,name:hex,...' [views]
import bpy, sys, math, os
a = sys.argv[sys.argv.index("--") + 1:]; src, out, spec = a[0], a[1], a[2]; views = (a[3] if len(a) > 3 else "front,q,back,face").split(",")
bpy.ops.wm.open_mainfile(filepath=src); sc = bpy.context.scene
show = {}
for s in spec.split(","):
    n, c = s.split(":"); show[n] = tuple(int(c[k:k + 2], 16) / 255 for k in (0, 2, 4))
for o in bpy.data.objects:
    if o.type != "MESH": continue
    base = o.name.split(".")[0]
    keep = base in show or any(o.name.startswith(k + "_") for k in show) or o.name.startswith("Human.") and not any(h in o.name for h in ("bob", "short", "long", "braid", "ponytail", "afro"))
    o.hide_render = not keep
    if keep and not o.name.startswith("Human."):
        k = next(k for k in show if base == k or o.name.startswith(k + "_")); col = show[k]
        m = bpy.data.materials.new("pv_" + o.name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
        lin = tuple(((c + 0.055) / 1.055) ** 2.4 for c in col); b.inputs["Base Color"].default_value = (*lin, 1); b.inputs["Roughness"].default_value = 0.9
        img = next((n.image for x in o.data.materials if x and x.use_nodes for n in x.node_tree.nodes if n.bl_idname == "ShaderNodeTexImage" and n.image and n.image.name.startswith("tex_")), None)   # cloth textures only (raw garments still carry the skin material)
        if img:
            t = m.node_tree.nodes.new("ShaderNodeTexImage"); t.image = img; mx = m.node_tree.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs[0].default_value = 1
            mx.inputs[6].default_value = (*lin, 1); m.node_tree.links.new(t.outputs["Color"], mx.inputs[7]); m.node_tree.links.new(mx.outputs[2], b.inputs["Base Color"])
        o.data.materials.clear(); o.data.materials.append(m)
sc.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE_NEXT"
sc.render.resolution_x, sc.render.resolution_y = 420, 720
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.62, 0.72, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 0.8
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); sun.data.energy = 3.5; sun.rotation_euler = (math.radians(50), 0, math.radians(30)); sc.collection.objects.link(sun)
bpy.ops.mesh.primitive_plane_add(size=6); g = bpy.context.active_object; gm = bpy.data.materials.new("g"); gm.use_nodes = True; gm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.18, 0.22, 0.1, 1); g.data.materials.append(gm)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 70
sc.view_settings.view_transform = "AgX"
top = max((o.matrix_world @ v.co).z for o in bpy.data.objects if o.type == "MESH" and o.name.startswith("Human.") and not o.hide_render for v in o.data.vertices)
V = {"front": (0, top * 0.55, 5.2), "q": (35, top * 0.55, 5.2), "back": (180, top * 0.55, 5.2), "side": (90, top * 0.55, 5.2), "face": (20, top - 0.12, 1.3), "faceb": (160, top - 0.12, 1.3)}
for name in views:
    ang, z, d = V[name]; r = math.radians(ang); cam.location = (d * math.sin(r), -d * math.cos(r), z); cam.rotation_euler = (math.radians(90), 0, r)
    sc.render.filepath = f"{out}_{name}.png"; bpy.ops.render.render(write_still=True)
