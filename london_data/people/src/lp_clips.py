# The London people's movements: CMU motion capture (cgspeed BVH; same joint names as MPFB's cmu_mb rig) retargeted onto one body (m1)
# and exported as clips only (clips.glb); the page re-bases them onto each body's own skeleton. Every looping clip ends by blending into
# the frames just before its start, so it loops without a jump, and is lightly smoothed (mocap jitter reads as twitching).
# Usage: Blender -b --python lp_clips.py -- body.blend out.glb name:file.bvh:t0:t1:mode ...   (mode: loop | inplace (a walk: travel
# removed, loop found by matching) | once)
import bpy, sys, math, numpy as np
from mathutils import Matrix, Quaternion, Vector
args = sys.argv[sys.argv.index("--") + 1:]
SRC, OUTGLB = args[0], args[1]; CLIPS = [a.split(":") for a in args[2:]]
bpy.ops.wm.open_mainfile(filepath=SRC); sc = bpy.context.scene; sc.render.fps = 30
rig = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]
RB = {b.name: b for b in rig.data.bones}
MAP = {"LeftHandFinger1": "LeftHandIndex1", "RightHandFinger1": "RightHandIndex1"}
order = [b.name for b in rig.data.bones]
hip_h = rig.data.bones["Hips"].head_local.z
BLEND = 0.7   # seconds of the seam blend

def sample(path, t0, t1, pre):
    """the BVH's poses (bone -> armature-space matrix on the target rig) from t0 - pre to t1 seconds, 30 a second"""
    bpy.ops.import_anim.bvh(filepath=path, axis_forward="-Z", axis_up="Y", rotate_mode="QUATERNION", use_fps_scale=True, update_scene_fps=False, update_scene_duration=False, global_scale=1.0)
    bvh = bpy.context.active_object; act = bvh.animation_data.action; fr = [int(round(k)) for k in act.frame_range]
    BB = {b.name: b for b in bvh.data.bones}
    s = hip_h / (BB["Hips"].head_local.z - min(BB["LeftToeBase"].head_local.z, BB["RightToeBase"].head_local.z)) * 0.98
    W0 = bvh.matrix_world; kids = {}
    for b in bvh.data.bones:
        if b.parent: kids.setdefault(b.parent.name, []).append(b)
    def bdir(b):
        ch = [c for c in kids.get(b.name, []) if (c.head_local - b.head_local).length > 1e-3]
        if not ch and not kids.get(b.name) and (b.tail_local - b.head_local).length > 1e-3: return (W0.to_3x3() @ (b.tail_local - b.head_local)).normalized()
        if not ch: return None
        return (W0.to_3x3() @ (sum((c.head_local for c in ch), Vector()) / len(ch) - b.head_local)).normalized()
    off, ALIGN = {}, {}
    for n in order:
        src = MAP.get(n, n)
        if src not in BB: continue
        qt = RB[n].matrix_local.to_quaternion(); qb = W0.to_quaternion() @ BB[src].matrix_local.to_quaternion()
        dt = (RB[n].tail_local - RB[n].head_local).normalized(); db = bdir(BB[src]); par = RB[n].parent.name if RB[n].parent else None
        align = dt.rotation_difference(db) if (db is not None and n != "Hips") else (ALIGN.get(par, Quaternion()) if par else Quaternion())
        ALIGN[n] = align; off[n] = qb.inverted() @ (align @ qt)
    f0 = max(fr[0], fr[0] + int((t0 - pre) * 30)); f1 = min(fr[1], fr[0] + int(t1 * 30)) if t1 > 0 else fr[1]
    poses = []
    for f in range(f0, f1 + 1):
        sc.frame_set(f); M = {}
        for n in order:
            if n not in off: continue
            wm = W0 @ bvh.pose.bones[MAP.get(n, n)].matrix; q = wm.to_quaternion() @ off[n]
            if n == "Hips": loc = wm.translation * s
            else: par = RB[n].parent.name; loc = (M[par] @ (RB[par].matrix_local.inverted() @ RB[n].matrix_local)).translation
            M[n] = Matrix.LocRotScale(loc, q, None)
        poses.append(M)
    bpy.data.objects.remove(bvh); bpy.data.actions.remove(act)
    return poses, (fr[0] + int(t0 * 30)) - f0   # poses, and how many of them come before t0

def local_q(p, n):
    return p[n].to_quaternion() if n == "Hips" else p[RB[n].parent.name].to_quaternion().inverted() @ p[n].to_quaternion()

def to_arrays(poses):   # per bone: local quaternions (frames x 4); and the hips' positions
    Q = {}
    for n in order:
        if n not in poses[0]: continue
        q = np.array([local_q(p, n)[:] for p in poses]); q *= np.sign((q * q[:1]).sum(1, keepdims=True) + 1e-9); Q[n] = q
    return Q, np.array([p["Hips"].translation[:] for p in poses])

def smooth(Q, H, k=(1, 2, 3, 2, 1)):
    k = np.array(k, float); k /= k.sum(); r = len(k) // 2
    def f(a):
        pad = np.concatenate([a[:1].repeat(r, 0), a, a[-1:].repeat(r, 0)]); return sum(pad[i:i + len(a)] * k[i] for i in range(len(k)))
    for n in Q: q = f(Q[n]); Q[n] = q / np.linalg.norm(q, axis=1, keepdims=True)
    return Q, f(H)

def slerp(a, b, w):
    d = (a * b).sum(1, keepdims=True); b = np.where(d < 0, -b, b); d = np.abs(d)
    out = a * (1 - w) + b * w   # nlerp (the frames blended are close together)
    return out / np.linalg.norm(out, axis=1, keepdims=True)

def loop_blend(Q, H, npre):
    """the clip is frames npre..end; its last frames are blended toward the frames just before its start, so end flows into start"""
    nb = min(npre, int(BLEND * 30)); L = len(H) - npre
    if nb < 2 or L <= nb + 2: return {n: q[npre:] for n, q in Q.items()}, H[npre:]
    w = ((np.arange(nb) + 1) / (nb + 1))[:, None]; w = w * w * (3 - 2 * w)
    out = {}
    for n, q in Q.items():
        body = q[npre:].copy(); tail = body[-nb:]; target = q[npre - nb:npre]; body[-nb:] = slerp(tail, target, w); out[n] = body
    Hb = H[npre:].copy(); Hb[-nb:] = Hb[-nb:] * (1 - w) + H[npre - nb:npre] * w
    return out, Hb

def find_cycle(Q, pmin, pmax):
    keys = [n for n in Q if n in ("LeftUpLeg", "RightUpLeg", "LeftLeg", "RightLeg", "LeftArm", "RightArm", "Spine", "Hips")]
    F = np.concatenate([Q[n] for n in keys], 1); V = np.gradient(F, axis=0); best = (1e9, 0, 0)
    for a in range(0, min(len(F) - 1, 30)):
        for b in range(a + int(pmin * 30), min(len(F), a + int(pmax * 30) + 1)):
            d = np.sum((F[a] - F[b]) ** 2) + 30 * np.sum((V[a] - V[b]) ** 2)
            if d < best[0]: best = (d, a, b)
    return best[1], best[2]

rig.animation_data_create()
for t in list(rig.animation_data.nla_tracks): rig.animation_data.nla_tracks.remove(t)   # (a body file may carry older clips)
rig.animation_data.action = None
for C in CLIPS:
    name, path, t0, t1, mode = C[:5]; cyc = tuple(map(float, C[5].split("-"))) if len(C) > 5 else (0.9, 1.5)
    t0, t1 = float(t0), float(t1)
    poses, npre = sample(path, t0, t1, BLEND + 0.1 if mode == "loop" else 0.0)
    Q, H = to_arrays(poses); Q, H = smooth(Q, H)
    if mode == "inplace":   # a walking cycle: matched loop, travel removed, facing the direction of travel
        a, b = find_cycle(Q, *cyc); Q = {n: q[a:b] for n, q in Q.items()}; H = H[a:b]
        d = H[-1] - H[0]; yaw = -math.atan2(d[0], -d[1]); print("TRAVEL", name, round(float(np.hypot(d[0], d[1])), 3), "m in", len(H), "frames")
        lin = H[0][:2] + (H[-1][:2] - H[0][:2]) * np.linspace(0, 1, len(H))[:, None]; H[:, :2] -= lin - H[0][:2]
        # blend the seam of the cycle too
        nb = 6; w = ((np.arange(nb) + 1) / (nb + 1))[:, None]
        for n in Q: Q[n][-nb:] = slerp(Q[n][-nb:], np.repeat(Q[n][:1], nb, 0), w)
    elif mode == "loop":
        Q, H = loop_blend(Q, H, npre)
        yaw = 0.0
    else:
        yaw = 0.0
    # face -Y (the bodies' forward): turn the whole clip by the hips' starting heading
    q0 = Quaternion(Q["Hips"][0]); fwd = q0 @ RB["Hips"].matrix_local.to_quaternion().inverted() @ Vector((0, -1, 0))
    if mode != "inplace": yaw = -math.atan2(fwd.x, -fwd.y)
    R = Quaternion((0, 0, 1), yaw); Rm = Matrix.Rotation(yaw, 3, "Z")
    Q["Hips"] = np.array([(R @ Quaternion(q))[:] for q in Q["Hips"]]); H = np.array([Rm @ Vector(h) for h in H])
    if mode != "inplace": H[:, :2] = H[:, :2] - H[:1, :2] + np.array([0.0, 0.0]) * 0   # stand where the clip starts (no drift off the spot)
    if mode == "loop":   # and no creeping over many loops: remove any net drift of the hips across the clip
        H[:, :2] -= (H[-1, :2] - H[0, :2]) * np.linspace(0, 1, len(H))[:, None]
    A = bpy.data.actions.new(name); rig.animation_data.action = A
    for k in range(len(H)):
        for n in Q:
            pb = rig.pose.bones[n]; q = Quaternion(Q[n][k])
            par = RB[n].parent
            if par: rel = (par.matrix_local.inverted() @ RB[n].matrix_local).to_quaternion(); basis = rel.inverted() @ q
            else: basis = RB[n].matrix_local.to_quaternion().inverted() @ q
            pb.rotation_mode = "QUATERNION"; pb.rotation_quaternion = basis; pb.keyframe_insert("rotation_quaternion", frame=k + 1)
            if n == "Hips":
                loc = RB[n].matrix_local.inverted() @ Matrix.LocRotScale(Vector(H[k]), q, None); pb.location = loc.translation; pb.keyframe_insert("location", frame=k + 1)
    tr = rig.animation_data.nla_tracks.new(); tr.name = name; tr.strips.new(name, 1, A); rig.animation_data.action = None
    print("CLIP", name, mode, len(H), "frames")
for o in [o for o in bpy.data.objects if o.type == "MESH"]: bpy.data.objects.remove(o)   # clips only: the bodies come in their own files
bpy.ops.export_scene.gltf(filepath=OUTGLB, export_format="GLB", export_apply=False, export_skins=True, export_animations=True, export_animation_mode="NLA_TRACKS",
                          export_yup=True, export_meshopt_compression_enable=True, export_optimize_animation_size=True)
import os; print("GLB KB", os.path.getsize(OUTGLB) // 1024)
