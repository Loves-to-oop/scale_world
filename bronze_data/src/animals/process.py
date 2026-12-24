# Run inside Blender (bpy used for image IO only):
#   Blender -b -P process.py -- <animal>
import sys, os, math, json
sys.path.insert(0, '/tmp/research/bronze/animals')
import numpy as np
import bpy
from glb import *

BASE = '/tmp/research/bronze/animals'
animal = sys.argv[sys.argv.index('--') + 1]
FPS = 30.0

# ------------------------------------------------------------------ helpers
def rot_only(M):
    R = M[:3, :3].copy()
    for c in range(3): R[:, c] /= np.linalg.norm(R[:, c])
    return R

def node_trs(g, i):
    n = g.j['nodes'][i]
    if 'matrix' in n:
        M = np.array(n['matrix']).reshape(4, 4).T
        sc = np.linalg.norm(M[:3, :3], axis=0)
        return [M[:3, 3].copy(), m2q(M[:3, :3] / sc), sc]
    return [np.array(n.get('translation', [0, 0, 0]), float), np.array(n.get('rotation', [0, 0, 0, 1]), float), np.array(n.get('scale', [1, 1, 1]), float)]

def clip_pose(g, ai, t):
    """local TRS of every node at time t of animation ai (or rest if ai None)"""
    P = {i: node_trs(g, i) for i in range(len(g.j['nodes']))}
    if ai is not None:
        a = g.j['animations'][ai]
        for c in a['channels']:
            sm = a['samplers'][c['sampler']]
            T = g.acc(sm['input'])[:, 0]; V = g.acc(sm['output'])
            k = {'translation': 0, 'rotation': 1, 'scale': 2}[c['target']['path']]
            P[c['target']['node']][k] = sample(T, V, t, k == 1)
    return P

def world_from_pose(g, P):
    return g.world(override={i: trs(*v) for i, v in P.items()})

def slice_anim(g, ai, t0, t1, name, nodes_ok=None):
    a = g.j['animations'][ai]
    new = {'name': name, 'channels': [], 'samplers': []}
    for c in a['channels']:
        if nodes_ok is not None and c['target']['node'] not in nodes_ok: continue
        sm = a['samplers'][c['sampler']]
        T = g.acc(sm['input'])[:, 0]; V = g.acc(sm['output'])
        rot = c['target']['path'] == 'rotation'
        times = [t for t in T if t0 - 1e-4 <= t <= t1 + 1e-4]
        if not times or abs(times[0] - t0) > 1e-4: times = [t0] + times
        if abs(times[-1] - t1) > 1e-4: times = times + [t1]
        vals = np.array([sample(T, V, t, rot) for t in times])
        times = np.array(times) - t0
        new['samplers'].append({'input': g.add_acc(times.reshape(-1, 1), 'SCALAR', minmax=True),
                                'output': g.add_acc(vals, NCname(vals.shape[1])), 'interpolation': 'LINEAR'})
        new['channels'].append({'sampler': len(new['samplers']) - 1, 'target': dict(c['target'])})
    return new

def NCname(n): return {1: 'SCALAR', 3: 'VEC3', 4: 'VEC4'}[n]

def author_anim(g, name, dur, base_pose, deltas, extra_nodes=()):
    """base_pose: dict node->[t,r,s] (constant). deltas(t) -> dict node -> list of (world_axis, angle).
    Keys every node that has deltas plus extra_nodes (constant)."""
    W = world_from_pose(g, base_pose)
    nf = int(round(dur * FPS)) + 1
    times = np.linspace(0, dur, nf)
    tracks = {}
    for fi, t in enumerate(times):
        d = deltas(t)
        for n, lst in d.items():
            q = base_pose[n][1].copy()
            Rw = rot_only(W[n])
            for ax, ang in lst:
                lax = Rw.T @ np.array(ax, float)
                q = qmul(q, qaxis(lax, ang))
            tracks.setdefault(n, []).append(q / np.linalg.norm(q))
    anim = {'name': name, 'channels': [], 'samplers': []}
    tin = g.add_acc(times.reshape(-1, 1), 'SCALAR', minmax=True)
    for n, qs in tracks.items():
        qs = np.array(qs)
        for k in range(1, len(qs)):
            if np.dot(qs[k], qs[k - 1]) < 0: qs[k] = -qs[k]
        anim['samplers'].append({'input': tin, 'output': g.add_acc(qs, 'VEC4'), 'interpolation': 'LINEAR'})
        anim['channels'].append({'sampler': len(anim['samplers']) - 1, 'target': {'node': n, 'path': 'rotation'}})
    return anim

def const_channels(g, anim, base_pose, nodes_paths):
    """add constant channels for (node,path) not already present in anim"""
    have = {(c['target']['node'], c['target']['path']) for c in anim['channels']}
    T = None
    for c in anim['channels']:
        T = g.acc(anim['samplers'][c['sampler']]['input'])[:, 0]; break
    dur = float(T[-1]) if T is not None else 1.0
    tin = g.add_acc(np.array([[0.0], [dur]]), 'SCALAR', minmax=True)
    for (n, p) in sorted(nodes_paths):
        if (n, p) in have: continue
        v = base_pose[n][{'translation': 0, 'rotation': 1, 'scale': 2}[p]]
        vals = np.array([v, v])
        anim['samplers'].append({'input': tin, 'output': g.add_acc(vals, NCname(len(v))), 'interpolation': 'LINEAR'})
        anim['channels'].append({'sampler': len(anim['samplers']) - 1, 'target': {'node': n, 'path': p}})

def image_bytes(g, img_index):
    im = g.j['images'][img_index]; bv = g.j['bufferViews'][im['bufferView']]
    o = bv.get('byteOffset', 0); return bytes(g.bin[o:o + bv['byteLength']]), im['mimeType']

def load_pixels(data, mime):
    fn = '/tmp/_tex_in.' + mime.split('/')[1]
    open(fn, 'wb').write(data)
    im = bpy.data.images.load(fn); w, h = im.size
    px = np.array(im.pixels[:]).reshape(h, w, 4); bpy.data.images.remove(im)
    return px

def save_pixels(px, maxsize=512):
    h, w = px.shape[:2]
    im = bpy.data.images.new('tex', w, h, alpha=False)
    im.pixels = px.ravel()
    s = min(1.0, maxsize / max(w, h))
    if s < 1: im.scale(int(w * s), int(h * s))
    im.filepath_raw = '/tmp/_tex_out.png'; im.file_format = 'PNG'; im.save()
    bpy.data.images.remove(im)
    return open('/tmp/_tex_out.png', 'rb').read()

def set_single_material(g, png, name):
    g.j['images'] = [{'bufferView': g.add_view(png), 'mimeType': 'image/png', 'name': name + '_basecolor'}]
    g.j['textures'] = [{'sampler': 0, 'source': 0}]
    g.j['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}]
    g.j['materials'] = [{'name': name, 'doubleSided': True,
                         'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0.0, 'roughnessFactor': 0.9}}]
    for m in g.j['meshes']:
        for p in m['primitives']:
            p['material'] = 0
            p['attributes'].pop('TANGENT', None)
    for k in ('extensionsUsed', 'extensionsRequired'): g.j.pop(k, None)

def lum_sat(px):
    r, gg, b = px[..., 0], px[..., 1], px[..., 2]
    mx = np.maximum(np.maximum(r, gg), b); mn = np.minimum(np.minimum(r, gg), b)
    return 0.299 * r + 0.587 * gg + 0.114 * b, (mx - mn) / np.maximum(mx, 1e-4)

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def merge_into(g, dst_node, src_node, uv_override=None):
    """append src mesh primitive (same skin) into dst primitive; remove src mesh"""
    pd = g.j['meshes'][g.j['nodes'][dst_node]['mesh']]['primitives'][0]
    ps = g.j['meshes'][g.j['nodes'][src_node]['mesh']]['primitives'][0]
    n0 = g.acc(pd['attributes']['POSITION']).shape[0]
    for k in list(pd['attributes']):
        A = g.acc(pd['attributes'][k]); B = g.acc(ps['attributes'][k])
        if k == 'TEXCOORD_0' and uv_override is not None: B = np.tile(uv_override, (len(B), 1))
        if k == 'JOINTS_0': pd['attributes'][k] = g.add_acc(np.r_[A, B], 'VEC4', 5123, target=34962)
        elif k == 'WEIGHTS_0': pd['attributes'][k] = g.add_acc(np.r_[A, B], 'VEC4', target=34962)
        else: pd['attributes'][k] = g.add_acc(np.r_[A, B], NCname(A.shape[1]) if A.shape[1] != 2 else 'VEC2', minmax=(k == 'POSITION'), target=34962)
    I = np.r_[g.acc(pd['indices'])[:, 0], g.acc(ps['indices'])[:, 0] + n0]
    pd['indices'] = g.add_acc(I.reshape(-1, 1), 'SCALAR', 5125, target=34963)
    del g.j['nodes'][src_node]['mesh']; g.j['nodes'][src_node].pop('skin', None)

def dominant_joints(g):
    out = []
    for n in g.j['nodes']:
        if 'mesh' not in n or 'skin' not in n: continue
        sk = g.j['skins'][n['skin']]['joints']
        for p in g.j['meshes'][n['mesh']]['primitives']:
            J = g.acc(p['attributes']['JOINTS_0']).astype(int); Wt = g.acc(p['attributes']['WEIGHTS_0'])
            out.append(np.array(sk)[J[np.arange(len(J)), Wt.argmax(1)]])
    return np.concatenate(out)

def wrap_root(g, yaw_deg, ref_pose, shoulder_joint, withers_m, foot_joints, exclude=()):
    """yaw, scale (withers), translate so feet on y=0 and origin between feet."""
    W = world_from_pose(g, ref_pose)
    P = g.skinned_positions(W)
    R = q2m(qaxis([0, 1, 0], math.radians(yaw_deg)))
    P2 = P @ R.T
    sh = R @ W[shoulder_joint][:3, 3]
    L = P2[:, 2].max() - P2[:, 2].min()
    m = np.abs(P2[:, 2] - sh[2]) < 0.03 * L
    if exclude: m &= ~np.isin(dominant_joints(g), list(exclude))
    sl = P2[m]
    withers = sl[:, 1].max() - P2[:, 1].min()
    s = withers_m / withers
    feet = np.array([R @ W[f][:3, 3] for f in foot_joints])
    cx, cz = feet[:, 0].mean(), feet[:, 2].mean()
    t = -s * np.array([cx, P2[:, 1].min(), cz])
    root = {'name': animal + '_root', 'rotation': list(qaxis([0, 1, 0], math.radians(yaw_deg))), 'scale': [s] * 3,
            'translation': list(t), 'children': list(g.j['scenes'][0]['nodes'])}
    g.j['nodes'].append(root)
    g.j['scenes'] = [{'name': animal, 'nodes': [len(g.j['nodes']) - 1]}]; g.j['scene'] = 0
    return s, withers * s


def dip_curve(t, dur, down=0.9):
    if t < down: return 0.5 - 0.5 * math.cos(t / down * math.pi)
    if t > dur - down: return 0.5 + 0.5 * math.cos((t - (dur - down)) / down * math.pi)
    return 1.0

def make_graze(g, base, chain, lat, up, head_joints, dur=5.0, clearance=0.01):
    """chain: list of (joint, weight); finds amplitude so muzzle just reaches ground; returns anim"""
    W0 = world_from_pose(g, base); P0 = g.skinned_positions(W0); ground = P0[:, 1].min(); H = P0[:, 1].max() - ground
    dom = dominant_joints(g); headm = np.isin(dom, head_joints)
    def pose_at(k):
        P = {i: [v[0], v[1].copy(), v[2]] for i, v in base.items()}
        Wb = W0
        for jn, w in chain:
            lax = rot_only(Wb[jn]).T @ np.array(lat, float)
            P[jn][1] = qmul(P[jn][1], qaxis(lax, k * w))
        return P
    best = None
    for kd in range(0, 101, 4):
        k = math.radians(kd)
        Pk = g.skinned_positions(world_from_pose(g, pose_at(k)))
        hmin = Pk[headm, 1].min() - ground
        if best is None or hmin < best[1] - 0.003 * H: best = (k, hmin)
        if hmin < clearance * H: break
    print('graze muzzle height frac', best[1] / H)
    K = best[0]; print('graze amplitude deg', math.degrees(K))
    def d(t):
        dp = dip_curve(t, dur); ph = 2 * math.pi * t
        out = {}
        for jn, w in chain: out[jn] = [(lat, K * w * dp)]
        hj = chain[-1][0]
        out[hj] = out[hj] + [(up, math.radians(7) * dp * math.sin(ph * 0.7)), (lat, math.radians(3) * dp * max(0, math.sin(ph * 1.6)))]
        return out
    return author_anim(g, 'graze', dur, base, d)


def stance_pose(g, ai, t0, t1, sideA, sideB):
    """Compose a standing pose from a walk: side A chains (list of joint lists, last joint = hoof) from the
    time when both side-A hooves are planted, side B chains from the time when both side-B hooves are planted."""
    ts = np.linspace(t0, t1, 60)
    H = {}
    for t in ts:
        W = g.world(anim=ai, t=t)
        for ch in sideA + sideB: H.setdefault(ch[-1], []).append(W[ch[-1]][1, 3])
    for k in H: H[k] = np.array(H[k]) - min(H[k])
    def best(side):
        cost = sum(H[ch[-1]] for ch in side); return ts[int(np.argmin(cost))]
    tA, tB = best(sideA), best(sideB)
    P = clip_pose(g, ai, tA); PB = clip_pose(g, ai, tB)
    for ch in sideB:
        for jn in ch: P[jn] = PB[jn]
    print('stance times', tA, tB)
    return P

# ------------------------------------------------------------------ per animal
g = None
if animal == 'cattle':
    g = GLB(BASE + '/raw/0e780cb5ab6d457198ded7d4e191a03e.glb')
    N = g.names()
    A = {a['name']: i for i, a in enumerate(g.j['animations'])}
    rest = clip_pose(g, None, 0)
    # texture recolour: Holstein -> dark red-brown Celtic shorthorn
    data, mime = image_bytes(g, 0)
    px = load_pixels(data, mime)
    lum, sat = lum_sat(px)
    coat = np.array([0.40, 0.19, 0.10])
    shade = (0.62 + 0.38 * lum)[..., None]
    col = coat * shade
    # keep coloured details (horns, muzzle, udder, hooves stay darkish)
    keep = (smooth(0.18, 0.35, sat) * smooth(0.25, 0.45, lum))[..., None]
    orig = px[..., :3] * np.array([0.85, 0.78, 0.72])
    px[..., :3] = col * (1 - keep) + orig * keep
    dark = np.unravel_index(np.argmin(lum + 10 * keep[..., 0]), lum.shape)
    h, w = lum.shape
    eye_uv = np.array([(dark[1] + 0.5) / w, 1 - (dark[0] + 0.5) / h])  # bpy rows bottom-up; glTF v top-down
    px[dark[0], dark[1], :3] = [0.03, 0.02, 0.02]
    png = save_pixels(px)
    merge_into(g, N['Object_62'], N['Object_64'], uv_override=eye_uv)
    set_single_material(g, png, 'cattle')
    # walk authoring
    X = [1, 0, 0]; Y = [0, 1, 0]
    T = 1.2; duty = 0.62; Aamp = math.radians(19)
    legs = {  # upper, knee/hock, fetlock, phase offset, front?
        'LH': ('lbl1_02', 'lbl2_03', 'twb.L_04', 0.00, False),
        'LF': ('lfl1_017', 'lfl2_018', 'twf.L_019', 0.25, True),
        'RH': ('lbr1_031', 'lbr2_032', 'twb.R_033', 0.50, False),
        'RF': ('lfr1_021', 'lfr2_022', 'twf.R_023', 0.75, True)}
    def deltas(t):
        d = {}
        for k, (up, mid, fet, off, front) in legs.items():
            p = (t / T - off) % 1.0
            if p < duty:
                phi = Aamp * (1 - 2 * p / duty); flex = 0.0
            else:
                s_ = (p - duty) / (1 - duty)
                phi = -Aamp + 2 * Aamp * (s_ * s_ * (3 - 2 * s_)); flex = math.sin(math.pi * s_)
            d[N[up]] = [(X, -phi)]
            if front:
                d[N[mid]] = [(X, math.radians(60) * flex)]
                d[N[fet]] = [(X, math.radians(25) * flex)]
            else:
                d[N[mid]] = [(X, -math.radians(35) * flex)]
                d[N[fet]] = [(X, math.radians(30) * flex)]
        ph = 2 * math.pi * t / T
        d[N['neck_011']] = [(X, math.radians(2.5) * math.sin(2 * ph))]
        d[N['head_012']] = [(X, -math.radians(2.0) * math.sin(2 * ph + 0.6))]
        d[N['spine_01']] = [(Y, math.radians(1.5) * math.sin(ph))]
        d[N['tail2_026']] = [(Y, math.radians(8) * math.sin(ph))]
        d[N['tail4_028']] = [(Y, math.radians(8) * math.sin(ph - 0.8))]
        return d
    walk = author_anim(g, 'walk', T, rest, deltas)
    idle = slice_anim(g, A['Armature|idle2'], 0, 3.6, 'idle')
    graze = make_graze(g, rest, [(N['neck2_010'], 0.75), (N['neck_011'], 0.25)], X, Y,
                       [N[x] for x in ('head_012', 'neck_011', 'horn.R_013', 'horn.L_014', 'ear.R_015', 'ear.L_016', 'headIK_035')])
    clips = [idle, walk, graze]
    feet = [N[x] for x in ('feetb.L_00', 'feetf.L_020', 'feetb.R_034', 'feetf.R_024')]
    scale, withers = wrap_root(g, 0, rest, N['lfl1_017'], 1.15, feet)
    base = rest

elif animal == 'sheep':
    g = GLB(BASE + '/raw/d02aca356cfb4d5b9836b7c4663bd447.glb')
    N = g.names(); joints = set(g.j['skins'][0]['joints'])
    a0 = g.j['animations'][0]
    T = g.acc(a0['samplers'][0]['input'])[:, 0]; t0, t1 = float(T.min()), max(float(g.acc(s['input'])[:, 0].max()) for s in a0['samplers'])
    walk = slice_anim(g, 0, t0, t1, 'walk', nodes_ok=joints)
    feetn = [N[x] for x in ('joint17_011', 'joint17_016', 'joint12_022', 'joint12_026')]
    ch = lambda *xs: [N[x] for x in xs]
    base = stance_pose(g, 0, t0, t1,
        [ch('joint13_07', 'joint14_08', 'joint15_09', 'joint16_010', 'joint17_011'), ch('joint19_023', 'joint9_024', 'joint10_025', 'joint11_00', 'joint12_026')],
        [ch('joint18_012', 'joint14_013', 'joint15_014', 'joint16_015', 'joint17_016'), ch('joint8_018', 'joint9_019', 'joint10_020', 'joint11_021', 'joint12_022')])
    # texture: Soay-like warm dark brown, keep pale rump/belly (mouflon pattern)
    data, mime = image_bytes(g, 0); px = load_pixels(data, mime)
    lum, sat = lum_sat(px)
    px[..., :3] = np.clip(px[..., :3] * np.array([0.80, 0.66, 0.52]) * (0.85 + 0.25 * smooth(0.6, 0.9, lum))[..., None], 0, 1)
    png = save_pixels(px); set_single_material(g, png, 'sheep')
    up = [0, 1, 0]; LAT = [0, 0, 1]  # model faces -X: lateral axis is Z
    neck, head = N['joint4_04'], N['joint5_05']
    def idle_d(t):
        ph = 2 * math.pi * t / 4.0
        return {neck: [(LAT, math.radians(3) * math.sin(ph))], head: [(up, math.radians(10) * math.sin(ph * 0.5)), (LAT, math.radians(4) * math.sin(ph + 1))],
                N['joint7_017']: [(up, math.radians(6) * math.sin(ph * 2))]}
    idle = author_anim(g, 'idle', 4.0, base, idle_d)
    clips = [idle, walk]
    scale, withers = wrap_root(g, 90, base, N['joint13_07'], 0.55, feetn, exclude=[N[x] for x in ('joint4_04', 'joint5_05', 'joint6_06')])

elif animal == 'pig':
    g = GLB(BASE + '/raw/92abe05c0496475c8a9c325fbd8e9c37.glb')
    N = g.names(); joints = set(g.j['skins'][0]['joints'])
    a0 = g.j['animations'][0]
    t0 = min(float(g.acc(s['input'])[:, 0].min()) for s in a0['samplers']); t1 = max(float(g.acc(s['input'])[:, 0].max()) for s in a0['samplers'])
    walk = slice_anim(g, 0, t0, t1, 'walk', nodes_ok=joints)
    feetn = [N[x] for x in ('joint25_017', 'joint10_01', 'joint5_025', 'joint30_023')]
    ch = lambda *xs: [N[x] for x in xs]
    base = stance_pose(g, 0, t0, t1,
        [ch('joint21_013', 'joint22_014', 'joint23_015', 'joint24_016', 'joint25_017'), ch('joint26_018', 'joint27_019', 'joint28_020', 'joint29_021', 'joint30_023')],
        [ch('joint6_026', 'joint7_027', 'joint8_028', 'joint9_029', 'joint10_01'), ch('joint1_00', 'joint2_011', 'joint3_022', 'joint4_024', 'joint5_025')])
    data, mime = image_bytes(g, 0); px = load_pixels(data, mime)
    # boar texture is already dark brown/black bristle; warm it slightly towards dark brown
    px[..., :3] = np.clip(px[..., :3] * np.array([1.55, 1.25, 1.05]), 0, 1)
    png = save_pixels(px); set_single_material(g, png, 'pig')
    X = [1, 0, 0]; Y = [0, 1, 0]
    def idle_d(t):
        ph = 2 * math.pi * t / 3.0
        return {N['joint15_06']: [(X, math.radians(4) * math.sin(ph)), (Y, math.radians(6) * math.sin(ph * 0.5))],
                N['joint16_07']: [(X, math.radians(6) * math.sin(2 * ph + 0.5))],
                N['joint18_09']: [(Y, math.radians(15) * math.sin(2 * ph))]}
    idle = author_anim(g, 'idle', 3.0, base, idle_d)
    clips = [idle, walk]
    scale, withers = wrap_root(g, 0, base, N['joint6_026'], 0.70, feetn)

elif animal == 'dog':
    g = GLB(BASE + '/raw/21b7336c58a442578ab88fc47233ef11.glb')
    N = g.names()
    walk = slice_anim(g, 0, 0.0, 40 / 30, 'walk')
    idle = slice_anim(g, 0, 44 / 30, 160 / 30, 'idle')
    clips = [idle, walk]
    base = clip_pose(g, 0, 44 / 30)
    data, mime = image_bytes(g, 0); px = load_pixels(data, mime)
    lum, sat = lum_sat(px)
    # ginger/tan -> plain mid-dark brown; keep dark nose/eyes
    px[..., :3] = np.clip(px[..., :3] * np.array([0.62, 0.50, 0.42]), 0, 1)
    png = save_pixels(px); set_single_material(g, png, 'dog')
    feetn = [N[x] for x in ('Bip001-L-Finger0_014', 'Bip001-R-Finger0_020', 'Bip001-L-Toe0_028', 'Bip001-R-Toe0_033')]
    scale, withers = wrap_root(g, 0, base, N['Bip001-L-UpperArm_011'], 0.50, feetn)

# make every clip key the same node/path set (avoids stale bones when cross-fading in three.js)
allnp = set()
for c in clips:
    for ch in c['channels']: allnp.add((ch['target']['node'], ch['target']['path']))
for c in clips: const_channels(g, c, base, allnp)
g.j['animations'] = clips
# drop original unused images/materials leftovers are pruned by gltf-transform
os.makedirs(BASE + '/work', exist_ok=True)
g.save(BASE + '/work/%s_stage1.glb' % animal)
print('RESULT', animal, 'scale', scale, 'withers', withers)
