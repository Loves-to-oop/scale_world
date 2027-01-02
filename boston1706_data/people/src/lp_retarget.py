# (copied from bronze_data/src/retarget.py; exports JPEG textures.) Retarget CMU motion capture (cgspeed BVH; same joint names as MPFB's cmu_mb rig) onto the villager, whose rest pose differs (arms lowered):
# each target bone's world rotation = BVH bone's world rotation x a constant offset found by aligning the target's rest direction to the BVH rest direction.
import bpy, sys, math, numpy as np
from mathutils import Matrix, Quaternion, Vector
args = sys.argv[sys.argv.index("--") + 1:]
SRC, OUTGLB = args[0], args[1]; CLIPS = [a.split(":") for a in args[2:]]   # name:file:start:end(seconds; 'cycle' = find a loop):inplace
bpy.ops.wm.open_mainfile(filepath=SRC); sc = bpy.context.scene; sc.render.fps = 30
rig = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]
RB = {b.name: b for b in rig.data.bones}
MAP = {"LeftHandFinger1": "LeftHandIndex1", "RightHandFinger1": "RightHandIndex1"}
order = [b.name for b in rig.data.bones]   # parents come first
hip_h = rig.data.bones["Hips"].head_local.z
def retarget(name, path, t0, t1, inplace):
    bpy.ops.import_anim.bvh(filepath=path, axis_forward="-Z", axis_up="Y", rotate_mode="QUATERNION", use_fps_scale=True, update_scene_fps=False, update_scene_duration=False, global_scale=1.0)
    bvh = bpy.context.active_object; act = bvh.animation_data.action
    fr = [int(round(k)) for k in act.frame_range]
    BB = {b.name: b for b in bvh.data.bones}
    s = hip_h / (BB["Hips"].head_local.z - min(BB["LeftToeBase"].head_local.z, BB["RightToeBase"].head_local.z) + 0.0) * 0.98
    W0 = bvh.matrix_world
    off = {}; ALIGN = {}
    kids = {}
    for b in bvh.data.bones:
        if b.parent: kids.setdefault(b.parent.name, []).append(b)
    def bdir(b):   # the BVH bone's direction from its joint to its children's joints (BVH importer tails are arbitrary for zero-length joints)
        ch = [c for c in kids.get(b.name, []) if (c.head_local - b.head_local).length > 1e-3]
        if not ch and not kids.get(b.name) and (b.tail_local - b.head_local).length > 1e-3: return (W0.to_3x3() @ (b.tail_local - b.head_local)).normalized()   # end site
        if not ch: return None
        return (W0.to_3x3() @ (sum((c.head_local for c in ch), Vector()) / len(ch) - b.head_local)).normalized()
    for n in order:
        src = MAP.get(n, n)
        if src not in BB: continue
        qt = RB[n].matrix_local.to_quaternion(); qb = (W0.to_quaternion() @ BB[src].matrix_local.to_quaternion())
        dt = (RB[n].tail_local - RB[n].head_local).normalized(); db = (W0.to_3x3() @ (BB[src].tail_local - BB[src].head_local)).normalized()
        db = bdir(BB[src]); par = RB[n].parent.name if RB[n].parent else None
        align = dt.rotation_difference(db) if (db is not None and n != "Hips") else (ALIGN.get(par, Quaternion()) if par else Quaternion())
        ALIGN[n] = align
        if n in ('Neck', 'Neck1', 'Head', 'Spine1', 'LeftHand'): print('ALN', n, round(math.degrees(align.angle), 1), 'bdir', None if db is None else tuple(round(c, 2) for c in db), 'tdir', tuple(round(c, 2) for c in dt))
        off[n] = qb.inverted() @ (align @ qt)
    f0, f1 = fr[0] + int(t0 * 30), min(fr[1], fr[0] + int(t1 * 30)) if t1 > 0 else fr[1]
    frames = list(range(f0, f1 + 1)); poses = []
    for f in frames:
        sc.frame_set(f); M = {}
        for n in order:
            src = MAP.get(n, n)
            if n not in off: continue
            pb = bvh.pose.bones[src]; wm = W0 @ pb.matrix
            q = wm.to_quaternion() @ off[n]
            if n == "Hips": loc = wm.translation * s
            else:
                par = RB[n].parent.name; rel = RB[par].matrix_local.inverted() @ RB[n].matrix_local; loc = (M[par] @ rel).translation
            M[n] = Matrix.LocRotScale(loc, q, None)
        poses.append(M)
    bpy.data.objects.remove(bvh); bpy.data.actions.remove(act)
    if CYC.get(name):
        pmin, pmax = CYC[name]
        def feat(p): return np.concatenate([np.array((p[n].to_quaternion() if n == "Hips" else (p[RB[n].parent.name].to_quaternion().inverted() @ p[n].to_quaternion()))[:]) * (1 if (p[n].to_quaternion() if n == "Hips" else (p[RB[n].parent.name].to_quaternion().inverted() @ p[n].to_quaternion())).w >= 0 else -1) for n in order if n in p and n != "Hips"])
        F = np.array([feat(p) for p in poses]); V = np.gradient(F, axis=0)
        best = (1e9, 0, 0)
        for a in range(0, min(len(F) - 1, int(1.0 * 30))):
            for b in range(a + int(pmin * 30), min(len(F), a + int(pmax * 30) + 1)):
                d = np.sum((F[a] - F[b]) ** 2) + 30 * np.sum((V[a] - V[b]) ** 2)
                if d < best[0]: best = (d, a, b)
        _, a, b = best; poses = poses[a:b]; print("LOOP", name, a, b, "err %.4f" % best[0])
    # root: start at the origin, facing -Y (the villager's forward); for in-place clips remove the overall travel
    hp = np.array([p["Hips"].translation[:] for p in poses])
    fwd0 = poses[0]["Hips"].to_quaternion() @ RB["Hips"].matrix_local.to_quaternion().inverted() @ Vector((0, -1, 0))
    yaw = -math.atan2(fwd0.x, -fwd0.y) if not inplace else 0.0
    if inplace:   # face the direction of travel
        d = hp[-1] - hp[0]; yaw = math.atan2(d[0], -d[1]) * -1; print("TRAVEL", name, round(float(np.hypot(d[0], d[1])), 3), "m in", len(hp), "frames")
    R = Matrix.Rotation(yaw, 4, "Z")
    for k, p in enumerate(poses):
        for n in p: p[n] = R @ p[n]
    hp = np.array([p["Hips"].translation[:] for p in poses])
    lin = hp[0][:2] + (hp[-1][:2] - hp[0][:2]) * np.linspace(0, 1, len(hp))[:, None] if inplace else np.repeat(hp[:1, :2], len(hp), 0)
    rig.animation_data_create(); A = bpy.data.actions.new(name); rig.animation_data.action = A
    for k, p in enumerate(poses):
        for n in order:
            if n not in p: continue
            pb = rig.pose.bones[n]; m = p[n].copy()
            if n == "Hips": m.translation = Vector((m.translation.x - lin[k][0], m.translation.y - lin[k][1], m.translation.z))
            if RB[n].parent:
                par = RB[n].parent.name; pm = p[par].copy()
                if par == "Hips": pm.translation = Vector((pm.translation.x - lin[k][0], pm.translation.y - lin[k][1], pm.translation.z))
                basis = (RB[par].matrix_local.inverted() @ RB[n].matrix_local).inverted() @ pm.inverted() @ m
            else: basis = RB[n].matrix_local.inverted() @ m
            pb.rotation_mode = "QUATERNION"; pb.rotation_quaternion = basis.to_quaternion(); pb.keyframe_insert("rotation_quaternion", frame=k + 1)
            if n == "Hips": pb.location = basis.translation; pb.keyframe_insert("location", frame=k + 1)
    tr = rig.animation_data.nla_tracks.new(); tr.name = name; st = tr.strips.new(name, 1, A); rig.animation_data.action = None
    print("CLIP", name, len(poses), "frames, scale %.4f" % s)
    for n in order: p = poses[0]
CYC = {"walk": (0.9, 1.4), "stand": (3.0, 6.0)}
if rig.animation_data:
    for t in list(rig.animation_data.nla_tracks): rig.animation_data.nla_tracks.remove(t)   # bodies are exported without clips now (clips.glb has them)
    rig.animation_data.action = None
for name, path, t0, t1, inpl in CLIPS: retarget(name, path, float(t0), float(t1), inpl == "1")
bpy.ops.wm.save_as_mainfile(filepath=OUTGLB.replace(".glb", ".blend"))
bpy.ops.export_scene.gltf(filepath=OUTGLB, export_format="GLB", export_apply=False, export_skins=True, export_animations=True, export_animation_mode="NLA_TRACKS", export_yup=True, export_image_format="JPEG", export_image_quality=82, export_extras=False, export_meshopt_compression_enable=True)
import os; print("GLB KB", os.path.getsize(OUTGLB) // 1024)
