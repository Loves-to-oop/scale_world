# sculpt_lib.py -- helpers for building Cambrian animals in Blender (run with Blender in the background:
#   Blender -b --factory-startup --python cambrian_data/sculpt/<species>.py)
# Each animal is built from the published descriptions (see the species script), from smooth lofted shapes (Catmull-Clark subdivided),
# not traced from anyone's picture. Coordinates are the page's own: y up, +z forward (the head), x to the animal's left; the body's
# length is 1 (scaled to the species' size in the page). Every vertex carries a 'tone' (which of the species' colours it takes:
# 0 back/belly by facing, 1 belly, 2 dark - eyes and joints, 3 limbs, 4 spines, 5 pale soft parts) and a 'shade' (a brightness
# multiplier: segment bands, flap veins). Export: a compact JSON of quantised arrays read by the page (SCULPT in cambrian_models.js).
import bpy, bmesh, math, json, base64, struct
from mathutils import Vector, Matrix

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

PARTS = []   # (object, subdivision levels)

def _new_obj(bm, name, tone, shade_fn, subd):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    at = me.attributes.new("tone", "FLOAT", "POINT"); sh = me.attributes.new("shade", "FLOAT", "POINT")
    for i, v in enumerate(me.vertices):
        at.data[i].value = tone(v.co) if callable(tone) else tone
        sh.data[i].value = shade_fn(v.co) if shade_fn else 1.0
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    if subd:
        m = ob.modifiers.new("sub", "SUBSURF"); m.levels = subd; m.render_levels = subd
    PARTS.append(ob); return ob

def loft(rings, name="loft", tone=0, shade=None, subd=1, caps=True):
    """rings: list of lists of Vector (same count each), front to back; joined into a closed tube, capped at both ends"""
    bm = bmesh.new(); vs = [[bm.verts.new(p) for p in r] for r in rings]; m = len(rings[0])
    for i in range(len(vs) - 1):
        for j in range(m):
            a, b, c, d = vs[i][j], vs[i][(j + 1) % m], vs[i + 1][(j + 1) % m], vs[i + 1][j]
            bm.faces.new((a, d, c, b))
    if caps:
        for k, flip in ((0, False), (len(vs) - 1, True)):
            c = sum((v.co for v in vs[k]), Vector()) / m; cv = bm.verts.new(c)
            for j in range(m):
                a, b = vs[k][j], vs[k][(j + 1) % m]
                bm.faces.new((cv, b, a) if not flip else (cv, a, b))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _new_obj(bm, name, tone, shade, subd)

def ring(center, w, h, b=None, e=1.0, m=12, frame=None):
    """a superellipse ring around center: half-width w (along frame x), height h above, b below (along frame y)"""
    b = h if b is None else b; X, Y = (frame or (Vector((1, 0, 0)), Vector((0, 1, 0))))
    out = []
    for j in range(m):
        a = j / m * 2 * math.pi; cs, sn = math.cos(a), math.sin(a)
        x = math.copysign(abs(cs) ** e, cs) * w; y = math.copysign(abs(sn) ** e, sn) * (h if sn > 0 else b)
        out.append(center + X * x + Y * y)
    return out

def body(stations, m=14, e=0.9, **kw):
    """stations: (z, w, h, b, yc) front to back, along -z"""
    return loft([ring(Vector((0, yc, z)), w, h, b, e, m) for (z, w, h, b, yc) in stations], **kw)

def frames(pts):
    """parallel-transport frames along a polyline"""
    T = [(pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized() for i in range(len(pts))]
    up = Vector((0, 1, 0)) if abs(T[0].y) < 0.9 else Vector((1, 0, 0))
    X = T[0].cross(up).normalized(); out = []
    for t in T:
        X = (X - t * X.dot(t)).normalized(); Y = t.cross(X).normalized(); out.append((X, Y))
    return out

def tube(pts, radii, m=8, flat=1.0, **kw):
    """a tube along a path, radius per point (flat < 1 squashes it along the frame's Y)"""
    fr = frames(pts)
    return loft([ring(p, r, r * flat, r * flat, 1.0, m, f) for p, r, f in zip(pts, radii, fr)], **kw)

def spike(a, b, r0, r1=0.0, m=6, **kw):
    n = 4; pts = [a.lerp(b, i / n) for i in range(n + 1)]
    return tube(pts, [r0 + (max(r1, r0 * 0.04) - r0) * i / n for i in range(n + 1)], m=m, **kw)

def blade(base, axis, side, length, width_fn, thick, n=10, k=5, **kw):
    """a flat blade (flap, fin): from base along axis for length, width_fn(u) across (along side), thickness thick"""
    up = axis.cross(side).normalized(); rings = []
    for i in range(n + 1):
        u = i / n; c = base + axis * (length * u); w = max(width_fn(u), length * 0.01)
        rings.append([c + side * (w * math.cos(j / (2 * k) * 2 * math.pi) * 0.5) + up * (thick * math.sin(j / (2 * k) * 2 * math.pi) * 0.5) for j in range(2 * k)])
    return loft(rings, **kw)

def ellipsoid(c, rx, ry, rz, m=12, n=8, **kw):
    rings = []
    for i in range(1, n):
        t = i / n; a = math.pi * t; z = math.cos(a) * rz; r = math.sin(a)
        rings.append([c + Vector((math.cos(j / m * 2 * math.pi) * rx * r, math.sin(j / m * 2 * math.pi) * ry * r, z)) for j in range(m)])
    return loft(rings, **kw)

def finish(path, target_tris=6000):
    """apply the subdivisions, join, decimate to the triangle budget, and write the compact JSON the page reads"""
    dg = bpy.context.evaluated_depsgraph_get(); bms = []
    allpos, allnor, alltone, allshade, allidx = [], [], [], [], []
    for ob in PARTS:
        ev = ob.evaluated_get(dg); me = bpy.data.meshes.new_from_object(ev)
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        tmp = bpy.data.objects.new("t", me); bpy.context.collection.objects.link(tmp); bms.append(tmp)
    # decimate only the big smooth parts to the budget; small sharp parts (spines, spikes: not subdivided) are kept whole, or they vanish
    small = [t for t, o in zip(bms, PARTS) if not o.modifiers]; big = [t for t, o in zip(bms, PARTS) if o.modifiers]
    nsmall = sum(len(t.data.polygons) for t in small); nbig = sum(len(t.data.polygons) for t in big); print('SCULPT_PRE', nbig, 'smooth +', nsmall, 'small')
    bpy.ops.object.select_all(action="DESELECT")
    for o in big: o.select_set(True)
    bpy.context.view_layer.objects.active = big[0]; bpy.ops.object.join(); ob = bpy.context.view_layer.objects.active
    room = max(target_tris - nsmall, target_tris * 0.4)
    if nbig > room:
        d = ob.modifiers.new("dec", "DECIMATE"); d.ratio = room / nbig; d.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier="dec")
    if small:
        bpy.ops.object.select_all(action="DESELECT")
        for o in small + [ob]: o.select_set(True)
        bpy.context.view_layer.objects.active = ob; bpy.ops.object.join(); ob = bpy.context.view_layer.objects.active
    me = ob.data; me.calc_loop_triangles()
    P = [v.co.copy() for v in me.vertices]; N = [v.normal.copy() for v in me.vertices]
    T = [me.attributes["tone"].data[i].value for i in range(len(P))]; S = [me.attributes["shade"].data[i].value for i in range(len(P))]
    I = [i for t in me.loop_triangles for i in t.vertices]
    mn = Vector((min(p.x for p in P), min(p.y for p in P), min(p.z for p in P))); mx = Vector((max(p.x for p in P), max(p.y for p in P), max(p.z for p in P)))
    span = [max(mx[k] - mn[k], 1e-6) for k in range(3)]
    q = lambda v, k: int(round((v - mn[k]) / span[k] * 65535))
    pos = struct.pack("<%dH" % (len(P) * 3), *[q(p[k], k) for p in P for k in range(3)])
    nor = struct.pack("<%db" % (len(N) * 3), *[max(-127, min(127, int(round(n[k] * 127)))) for n in N for k in range(3)])
    tn = struct.pack("<%dB" % len(T), *[max(0, min(5, int(round(t)))) for t in T])
    sd = struct.pack("<%dB" % len(S), *[max(0, min(255, int(round(s * 200)))) for s in S])
    ix = struct.pack("<%d%s" % (len(I), "H" if len(P) < 65536 else "I"), *I)
    out = {"min": list(mn), "span": span, "n": len(P), "big": len(P) >= 65536, "pos": base64.b64encode(pos).decode(), "nor": base64.b64encode(nor).decode(),
           "tone": base64.b64encode(tn).decode(), "shade": base64.b64encode(sd).decode(), "idx": base64.b64encode(ix).decode()}
    json.dump(out, open(path, "w")); print("SCULPT_OK", path, "verts", len(P), "tris", len(I) // 3)
