# Make one MakeHuman body for the London people (1066 / 1285), with the CMU-compatible rig, arms lowered from the A-pose and that made the
# rest pose (so garments can hang from the shoulders), scaled to a stature from the skeletal record. Usage:
#   Blender -b --factory-startup --python lp_body.py -- '{"name":"m1","gender":1,"age":0.5,...,"height_cm":171}'
import bpy, sys, json, math
from mathutils import Matrix
from bl_ext.user_default.mpfb.services.humanservice import HumanService
A = json.loads(sys.argv[sys.argv.index("--") + 1]); OUT = "/tmp/research/london_people/"
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
hi = HumanService._create_default_human_info_dict()
hi["phenotype"].update({k: A[k] for k in ("gender", "age", "muscle", "weight", "height", "proportions") if k in A})
hi.update({"rig": "cmu_mb", "proxy": A["proxy"], "eyebrows": A.get("eyebrows", "eyebrow001/eyebrow001.mhclo"), "eyes": "low-poly/low-poly.mhclo",
           "skin_mhmat": A["skin"], "skin_material_type": "MAKESKIN"})
if A.get("hair"): hi["hair"] = A["hair"]
ds = HumanService.get_default_deserialization_settings(); ds["subdiv_levels"] = 0
HumanService.deserialize_from_dict(hi, ds)
rig = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]
if "Human" in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects["Human"])
# arms down 30 degrees from the A-pose, applied as the rest pose
for side, sgn in (("Left", 1), ("Right", -1)):
    pb = rig.pose.bones[side + "Arm"]; h = pb.head.copy()
    pb.matrix = Matrix.Translation(h) @ Matrix.Rotation(math.radians(A.get("armdrop", 30)) * sgn, 4, "Y") @ Matrix.Translation(-h) @ pb.matrix
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
for o in [o for o in bpy.data.objects if o.type == "MESH"]:
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    if o.data.shape_keys: o.shape_key_clear()
    o.data = me
    for m in [m for m in o.modifiers if m.type != "ARMATURE"]: o.modifiers.remove(m)
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode="POSE"); bpy.ops.pose.armature_apply(selected=False); bpy.ops.object.mode_set(mode="OBJECT")
# stature: scale the whole figure so the top of the head is at height_cm (barefoot)
dg = bpy.context.evaluated_depsgraph_get()
body = [o for o in bpy.data.objects if o.type == "MESH" and A["proxy"].split("/")[0] in o.name][0]
zs = [(body.matrix_world @ v.co).z for v in body.data.vertices]; top = max(zs) - min(zs)
k = A["height_cm"] / 100 / top; print("HEIGHT before", round(top, 3), "scale", round(k, 3))
if abs(k - 1) > 0.002:
    rig.scale = (k, k, k)
    for o in bpy.data.objects:
        if o.type == "MESH" and o.parent != rig: o.scale = (k, k, k)
    bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
for o in bpy.data.objects: print("OBJ", o.name, o.type, len(o.data.vertices) if o.type == "MESH" else "")
bpy.ops.wm.save_as_mainfile(filepath=OUT + A["name"] + "_body.blend")
print("DONE", A["name"])
