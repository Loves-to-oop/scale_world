import bpy, os, json
from bl_ext.user_default.mpfb.services.humanservice import HumanService
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
hi = HumanService._create_default_human_info_dict()
hi["phenotype"].update({"gender": 0.0, "age": 0.62, "muscle": 0.62, "weight": 0.55, "height": 0.42})
hi.update({"rig": "cmu_mb", "proxy": "female1605/female1605.proxy", "hair": "braid01/braid01.mhclo", "eyebrows": "eyebrow001/eyebrow001.mhclo",
           "eyes": "low-poly/low-poly.mhclo", "skin_mhmat": "middleage_caucasian_female/middleage_caucasian_female.mhmat", "skin_material_type": "MAKESKIN"})
ds = HumanService.get_default_deserialization_settings(); ds["subdiv_levels"] = 0
bm = HumanService.deserialize_from_dict(hi, ds)
dg = bpy.context.evaluated_depsgraph_get()
for o in bpy.data.objects:
    if o.type == "MESH":
        me = o.evaluated_get(dg).to_mesh(); tris = sum(len(p.vertices) - 2 for p in me.polygons)
        print("OBJ", o.name, "tris", tris, "groups", len(o.vertex_groups), "mats", [m.name for m in o.data.materials], "verts", len(me.vertices))
    else: print("OBJ", o.name, o.type)
rig = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]; print("BONES", [b.name for b in rig.data.bones])
bpy.ops.wm.save_as_mainfile(filepath="/tmp/research/bronze/villager/body.blend")
