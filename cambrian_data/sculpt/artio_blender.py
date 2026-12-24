# artio_blender.py -- the arthropods (trilobites, other artiopods, megacheirans, fuxianhuiids, bivalved forms) built in Blender from the same
# per-species descriptions the page uses (artio_params.json, exported from REC), as one smooth, continuous exoskeleton rather than stacked
# pieces: the dorsal shield lofted from head to tail with each tergite overlapping the next (a raised rear lip, a groove in front), pleural tips
# grown out of the outline, a raised axial lobe and glabella on trilobites, eye ridges, jointed legs and antennae. Run (all, or named ones):
#   Blender -b --factory-startup --python artio_blender.py -- [Genus species ...]
import sys, os, math, json; sys.path.insert(0, os.path.dirname(__file__))
import sculpt_lib as S
from sculpt_lib import *
from mathutils import Vector
HERE = os.path.dirname(__file__)
P = json.load(open(os.path.join(HERE, "artio_params.json")))
want = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else list(P)

def lerp_arr(arr, t):
    if t <= arr[0][0]: return arr[0][1]
    for (a, va), (b, vb) in zip(arr, arr[1:]):
        if t <= b: return va + (vb - va) * (t - a) / max(1e-6, b - a)
    return arr[-1][1]
def sstep(x, a, b): t = max(0.0, min(1.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)

def section(z, w, h, b, yc, axW=0.0, axH=0.0, m=32):
    """a cross-section: a domed top (with a raised axial lobe of half-width axW, extra height axH), a nearly flat underside"""
    pts = []
    for j in range(m):
        a = j / m * 2 * math.pi; cx = math.cos(a); x = cx * w; up = math.sin(a) >= 0
        f = math.sqrt(max(0.0, 1 - cx * cx))
        if up: y = yc + h * f ** 0.75 + (axH * math.exp(-(x / axW) ** 2) * f if axW > 0 else 0)
        else: y = yc - b * f ** 0.9
        pts.append(Vector((x, y, z)))
    return pts

def build(name, o):
    S.reset(); S.PARTS.clear()
    L = 1.0; W = o.get("W", 0.5); th = o.get("thick", 0.06); C = o.get("ceph") or {}; cl = C.get("len", 0.3); zF = 0.5; n = int(o.get("segs", 10))
    tail = o.get("tail") or {}; ttype = tail.get("type"); tl = tail.get("len", 0.1)
    trunkL = 1 - cl - (0 if ttype in ("spine", "furca") else tl) * (1 if ttype == "shield" else 0.9)
    legs = o.get("legs"); nl = min(n + 2, 20) if legs is None else int(legs)
    legH = 0 if nl == 0 else o.get("stand", 0.03); yb = legH + th * 0.35
    out = C.get("outline") or [[0, 0.3], [0.15, 0.68], [0.4, 0.92], [0.7, 1], [1, 1]]
    trunk = o.get("trunk") or [[0, 1], [0.5, 0.9], [1, 0.45]]
    ax = o.get("axis") or 0; dome = C.get("dome", 1.1); glab = C.get("glab", 1.3)
    SV = o.get("shellV"); shellBack = (zF - (SV.get("back", 0.02)) - SV.get("len", 0.7) * 0.92) if SV else -9
    hasHead = not SV or SV.get("head", True) is not False
    pl = o.get("pleura") or 0
    # --- the dorsal shield, as one loft: stations front to back ---
    st = []; segz = []
    if hasHead:
        for i in range(13):
            t = i / 12; f = lerp_arr(out, t); w = max(W / 2 * f * o.get("headW", 1), 0.012)
            st.append((zF - t * cl, w, th * dome * math.sqrt(max(0.05, f)) * (0.85 + 0.15 * math.sin(math.pi * t)), th * 0.25, W / 2 * ax * glab * (1 - 0.35 * t) if ax else 0, th * 1.8 * math.sin(math.pi * min(1, 0.15 + t)) if ax else 0))   # the raised glabella
    tz0 = zF - cl; dz = trunkL / max(1, n)
    for k in range(n):
        z0 = tz0 - k * dz; segz.append(z0)
        if SV and z0 > shellBack + dz: continue
        for j in range(8):
            u = j / 8; t = (k + u) / n; w0 = W / 2 * lerp_arr(trunk, t)
            tip = (0.35 * min(pl, 0.12) / 0.12 if pl else 0) * math.exp(-((u - 0.8) / 0.16) ** 2)   # pleural tips, pointing back, grown from the outline
            st.append((z0 - u * dz, w0 * (1 + tip * 0.5), th * (0.7 + 0.3 * u ** 0.7), th * 0.25, W / 2 * ax * (1 - 0.4 * t) if ax else 0, th * 1.5 * (0.8 + 0.2 * u) if ax else 0))   # each tergite rising to a lip that overlaps the next
    zt = tz0 - trunkL
    if ttype in ("pygidium", "shield"):
        tw = W / 2 * tail.get("w", 0.4)
        for i in range(1, 9):
            t = i / 8; e = 3 if ttype == "shield" else 1.6
            st.append((zt - t * tl, max(tw * math.sqrt(max(0, 1 - t ** e)), 0.006), th * 0.8 * (1 - 0.6 * t), th * 0.2, W / 2 * ax * 0.6 * (1 - t) if ax else 0, th * 0.5 * (1 - t) if ax else 0))
    if len(st) >= 2:
        z_end = st[-1][0]
        rings = [section(z, w, h, b, yb, aw, ah) for (z, w, h, b, aw, ah) in st]
        def shade(c):   # grooves between tergites, darker; a faint mottle
            s = 1.0
            for z0 in segz:
                d = c.z - z0
                s = min(s, 1 - 0.5 * math.exp(-((d - 0.0015) / 0.0035) ** 2))
            if hasHead and abs(c.z - (zF - cl)) < 0.006: s = min(s, 0.5)
            if ax:   # the axial furrows either side of the raised axis, and the paler axis itself
                aw = W / 2 * ax * (glab if c.z > zF - cl else 1)
                if c.y > yb: s *= (1 - 0.32 * math.exp(-((abs(c.x) - aw) / 0.012) ** 2)) * (1.08 if abs(c.x) < aw * 0.85 else 1.0)
            s *= 0.68 + 0.32 * max(0.0, min(1.0, (c.y - yb) / (th * (2.2 if ax else 1.1))))   # baked relief: the high axis and glabella lighter, the low pleural fields darker
            if o.get("net"): s *= 0.82 + 0.18 * min(1, 3 * min(abs(math.sin(c.x * 140 + c.z * 60)), abs(math.sin(c.z * 150 - c.x * 50))))   # a reticulate net (Retifacies)
            return s * (0.94 + 0.06 * math.sin(c.x * 211 + c.z * 97) * math.sin(c.z * 173))
        loft(rings, name="shield", tone=0, shade=shade, subd=1)
    # --- head extras: genal spines, side spines, forward spines, rostrum, occipital spine ---
    if hasHead:
        mx = max(q[1] for q in out)
        if C.get("genal"):
            for s in (-1, 1):
                ang = math.atan2(C.get("genalOut", 0.1), 0.3); x0 = s * W / 2 * mx * 0.95; z0 = zF - cl * 0.95; Lg = C["genal"]
                mid = Vector((x0 + s * math.sin(ang) * Lg * 0.45, yb, z0 - math.cos(ang) * Lg * 0.45)); tp = Vector((mid.x + s * math.sin(ang * 0.35) * Lg * 0.55, yb - th * 0.15, mid.z - math.cos(ang * 0.35) * Lg * 0.55))
                tube([Vector((x0, yb + th * 0.1, z0)), mid, tp], [0.014, 0.008, 0.0006], m=7, name="genal", tone=0, subd=1)
        if C.get("latSp"):
            nn, ll = C["latSp"]
            for i in range(int(nn)):
                t = (i + 1) / (nn + 1); w = W / 2 * lerp_arr(out, t)
                for s in (-1, 1): spike(Vector((s * w * 0.95, yb, zF - t * cl)), Vector((s * (w + ll * 0.7), yb - th * 0.3, zF - t * cl + ll * 0.5)), 0.006, name="lsp", tone=4, subd=0)
        if C.get("frontSp"):
            for s in (-1, 1): w = W / 2 * lerp_arr(out, 0.08); spike(Vector((s * w * 0.9, yb, zF - cl * 0.05)), Vector((s * w * 1.1, yb + th * 0.2, zF + C["frontSp"])), 0.007, name="fsp", tone=4, subd=0)
        if o.get("rostrum"): ellipsoid(Vector((0, yb + th * 0.2, zF + o["rostrum"] * 0.2)), W * 0.1, th * 0.4, o["rostrum"], name="rostrum", tone=0, subd=1)
        if o.get("occSpine"): tube([Vector((0, yb + th * 1.3, zF - cl * 0.92)), Vector((0, yb + th * 1.3 + o["occSpine"] * 0.2, zF - cl * 0.92 - o["occSpine"]))], [0.009, 0.0008], m=6, name="occ", tone=4, subd=0)
    # --- pleural spines (long ones), macropleural and axial spines, dorsal spines ---
    for k, z0 in enumerate(segz):
        if SV and z0 > shellBack + dz: continue
        t = (k + 0.8) / n; w = W / 2 * lerp_arr(trunk, t); zz = z0 - dz * 0.75
        if pl > 0.06:
            for s in (-1, 1): spike(Vector((s * w * 0.95, yb, zz)), Vector((s * (w + W * pl * o.get("pleuraOut", 0.4)), yb - th * 0.1, zz - W * pl * o.get("sweep", 0.9))), min(dz * 0.3, 0.012), name="pleura", tone=0, subd=0)
        if o.get("dspine") and k % int(o.get("dspineEvery", 1)) == 0 and o.get("dspineFrom", 0) <= k < o.get("dspineN", 999):
            spike(Vector((0, yb + th * 1.1, z0 - dz * 0.5)), Vector((0, yb + th + o["dspine"], z0 - dz * 0.5 - o["dspine"] * 0.5)), 0.008, name="dsp", tone=4, subd=0)
    for M in o.get("macro") or []:
        if M["k"] >= n: continue
        z0 = tz0 - (M["k"] + 0.5) * dz; w = W / 2 * lerp_arr(trunk, (M["k"] + 0.5) / n)
        if M.get("kind") == "axial": spike(Vector((0, yb + th * 1.3, z0)), Vector((0, yb + th * 1.3 + M["len"] * M.get("up", 0.25), z0 - M["len"])), 0.012, name="macro", tone=4, subd=0)
        else:
            for s in (-1, 1): spike(Vector((s * w * 0.9, yb, z0)), Vector((s * (w + M["len"] * M.get("out", 0.15)), yb - th * 0.2, z0 - M["len"])), 0.011, name="macro", tone=4, subd=0)
    # --- the tail ---
    if ttype == "spine": tube([Vector((0, yb + th * 0.3, zt + 0.01)), Vector((0, yb + th * tail.get("up", 0.3) * 0.5, zt - tail.get("len", 0.1) * 0.5)), Vector((0, yb + th * tail.get("up", 0.3), zt - tail.get("len", 0.1)))], [tail.get("r", 0.016), tail.get("r", 0.016) * 0.6, 0.0008], m=7, name="tspine", tone=4, subd=1)
    elif ttype == "furca":
        for s in (-1, 1): tube([Vector((s * W * 0.03, yb, zt)), Vector((s * W * tail.get("spread", 0.15) * 0.5, yb, zt - tl * 0.5)), Vector((s * W * tail.get("spread", 0.15), yb, zt - tl))], [0.01, 0.007, 0.0008], m=6, name="furca", tone=3, subd=1)
    elif ttype == "fan":
        for s in (-1, 0, 1):
            ax_ = Vector((s * 0.35, 0, -1)).normalized(); blade(Vector((s * W * 0.04, yb, zt + 0.005)), ax_, Vector((0, 0, 1)).cross(Vector((0, 1, 0))).normalized() if s == 0 else Vector((1, 0, s * 0.35)).normalized(), tl * 1.1, lambda u: W * 0.11 * math.sin(math.pi * min(1, u * 0.9 + 0.1)) ** 0.6, th * 0.15, n=8, k=5, name="fan", tone=0, subd=1)
    if tail.get("tspine"): spike(Vector((0, yb + th * 0.2, zt - tl * 0.8)), Vector((0, yb + th * 0.2, zt - tl - tail["tspine"])), 0.009, name="tsp", tone=4, subd=0)
    if ttype in ("pygidium", "shield"):
        tw = W / 2 * tail.get("w", 0.4); e = 3 if ttype == "shield" else 1.6
        if tail.get("spines"):
            for s in (-1, 1): spike(Vector((s * tw * 0.6, yb, zt - tl * 0.7)), Vector((s * tw * 0.9, yb, zt - tl - tail["spines"])), 0.008, name="tsp2", tone=4, subd=0)
        for kk in range(int(o.get("marginSp", 0))):
            t = 0.05 + 0.9 * kk / max(1, o["marginSp"]); w = max(tw * math.sqrt(max(0, 1 - t ** e)), 0.01)
            for s in (-1, 1): spike(Vector((s * w * 0.97, yb, zt - t * tl)), Vector((s * (w + 0.03), yb - th * 0.1, zt - t * tl - 0.03)), 0.005, name="msp", tone=4, subd=0)
    # --- swimming flaps (Erratus) ---
    if isinstance(o.get("flaps"), list):
        nf, fs = o["flaps"]
        for k in range(min(int(nf), n)):
            t = k / max(1, nf - 1); z = tz0 - (k + 0.5) * dz; wb = W / 2 * lerp_arr(trunk, (k + 0.5) / n); sz = W * fs * (1 - 0.45 * t); sw = 0.3 + 0.4 * t
            for s in (-1, 1): blade(Vector((s * wb, yb - th * 0.2, z)), Vector((s * math.cos(sw), -0.1, -math.sin(sw))).normalized(), Vector((-math.sin(sw) * s, 0, -math.cos(sw))).normalized(), sz, lambda u, dz=dz: dz * 1.6 * math.sqrt(max(0.05, 1 - u * u)), th * 0.08, n=6, k=4, name="flap", tone=0, subd=1)
    # --- eyes ---
    E = o.get("eyes")
    if E:
        er = E.get("r", 0.02)
        for s in (-1, 1):
            ex = s * W / 2 * E.get("x", 0.4); ez = zF - cl * E.get("z", 0.3); ty = E.get("type")
            if ty == "crescent":
                arc = [Vector((ex + s * math.sin(a) * er * 0.6, yb + th * 1.05 + 0.002, ez + math.cos(a) * er * 1.6)) for a in [i / 8 * math.pi for i in range(9)]]
                tube(arc, [er * 0.35] * 9, m=6, name="eye", tone=2, subd=1)
            elif ty == "stalk":
                tp = Vector((s * W / 2 * E.get("out", 0.75), yb + th * E.get("up", 1.3), zF - cl * E.get("z", 0.05) + 0.02))
                tube([Vector((s * W * 0.12, yb + th * 0.6, zF - cl * 0.1)), tp], [er * 0.35, er * 0.3], m=7, name="estalk", tone=3, subd=1)
                ellipsoid(tp, er, er * 0.9, er * 1.2, name="eye", tone=2, subd=1)
            else: ellipsoid(Vector((ex, yb + th * (0.1 if ty == "ventral" else 1.0), ez)), er, er * 0.8, er, name="eye", tone=2, subd=1)
    if o.get("eye3"): ellipsoid(Vector((0, yb + th * 1.1, zF - cl * 0.1)), 0.012, 0.01, 0.012, name="eye3", tone=2, subd=1)
    # --- antennae ---
    if o.get("ant"):
        AL = o["ant"]
        for s in (-1, 1):
            pts = []; an = 7
            for i in range(an + 1):
                t = i / an; a = o.get("antSpread", 0.35) + t * o.get("antCurl", 0.5)
                pts.append(Vector((s * (W * 0.12 + math.sin(a) * AL * t), yb + th * 0.4 + AL * 0.08 * math.sin(t * math.pi), zF + math.cos(a) * AL * t * 0.95 - 0.02)))
            r0 = 0.012 if o.get("antSp") else 0.008
            tube(pts, [r0 * (1 - 0.75 * i / an) for i in range(an + 1)], m=6, name="ant", tone=3, subd=1)
            if o.get("antSp"):
                for i in range(1, an): spike(pts[i], pts[i] + Vector((-s * 0.03, -0.012, 0.01)), 0.003, name="antsp", tone=4, subd=0)
    # --- great appendages ---
    G = o.get("great")
    if G:
        GL = G.get("len", 0.3)
        for s in (-1, 1):
            base = Vector((s * W * 0.15, yb + th * 0.2, zF - 0.02)); elbow = base + Vector((s * GL * 0.2, th * 0.6, GL * 0.3)); gt = G.get("type")
            if gt == "raptor":
                pts = [base.copy()]; a = -0.15; p = base.copy()
                for i in range(1, 7): a += 0.28 * (i / 6) ** 1.5; p = p + Vector((s * GL * 0.03, -math.sin(a) * GL / 6, math.cos(a) * GL / 6)); pts.append(p)
                tube(pts, [0.02 - 0.011 * i / 6 for i in range(7)], m=8, name="raptor", tone=3, subd=1)
                for i in range(1, 6): spike(pts[i], pts[i] + Vector((-s * GL * 0.05, -GL * 0.3 * (1 - 0.3 * i / 6), GL * 0.08)), 0.008, name="rsp", tone=4, subd=0)
            else:
                tube([base, base.lerp(elbow, 0.5), elbow], [0.016, 0.015, 0.013], m=8, name="gbase", tone=3, subd=1)
                if gt == "whip":
                    for f in (-1, 0, 1):
                        pts = [elbow] + [elbow + Vector((s * GL * (0.15 + 0.2 * f) * t, GL * 0.15 * math.sin(t * math.pi) + GL * 0.1 * f * t, GL * t * (1.05 - 0.1 * t))) for t in [i / 6 for i in range(1, 7)]]
                        tube(pts, [0.006 - 0.0045 * i / 6 for i in range(7)], m=5, name="whip", tone=3, subd=1)
                else:
                    for f in range(4): a0 = elbow + Vector((0, 0, GL * 0.1 * f)); spike(a0, a0 + Vector((-s * GL * 0.05, -GL * 0.22, GL * 0.22)), 0.009, name="claw", tone=3, subd=0)
    # --- legs: jointed, splayed out and down to the floor ---
    if nl > 0:
        ll = o.get("legLen", 0.18); span = cl * 0.6 + trunkL * 0.95
        for k in range(nl):
            z = zF - cl * 0.4 - span * k / nl; wb = W / 2 * (0.6 if k * span / nl < cl else lerp_arr(trunk, max(0, min(1, (k * span / nl - cl * 0.6) / trunkL)))) * 0.55
            for s in (-1, 1):
                spl = 0.15 if SV else 1.0
                a = Vector((s * wb, yb - th * 0.1, z)); b = Vector((s * (wb + ll * 0.55 * spl), yb * 0.65 + th * 0.2 - (ll * 0.45 if SV else 0), z - ll * 0.05))
                c = Vector((s * (wb + ll * 0.8 * spl), (yb - min(ll * 0.9, SV.get("h", 0.35) * 0.42 + ll * 0.12)) if SV else 0.0, z - ll * 0.15))
                tube([a, a.lerp(b, 0.5), b, b.lerp(c, 0.5), c], [0.0065, 0.006, 0.0055, 0.0045, 0.003], m=5, name="leg", tone=3, subd=0)
    # --- a bivalved carapace ---
    if SV:
        sl = SV.get("len", 0.7); sh = SV.get("h", 0.35); zc = zF - sl * 0.5 - SV.get("back", 0.02)
        vw = max(W * SV.get("w", 0.45) * 0.32, W / 2 * max(q[1] for q in trunk) * 1.1)
        so = SV.get("outline") or [[0, 0.4, 0.15], [0.1, 0.82, 0.6], [0.5, 1, 1], [0.9, 0.86, 0.65], [1, 0.4, 0.12]]
        yh = yb + sh * 0.12; rings = []
        for i in range(17):
            t = i / 16; tp = lerp_arr([[q[0], q[1]] for q in so], t); bt = lerp_arr([[q[0], q[2]] for q in so], t); r = math.sqrt(max(0.02, math.sin(math.pi * max(0.02, min(0.98, t)))))
            rings.append(section(zc + sl * 0.5 - t * sl, max(vw * r * SV.get("bulge", 1), 0.01), sh * 0.5 * tp, sh * 0.5 * bt, yh, 0, 0, m=22))
        loft(rings, name="valves", tone=0, shade=lambda c, yh=yh, sh=sh: (0.7 if abs(c.x) < 0.004 and c.y > yh else 1.0) * (0.92 + 0.08 * math.sin(c.z * 120)), subd=1)
        if SV.get("spines"):
            yt = yh + sh * 0.3
            spike(Vector((0, yt, zc + sl * 0.4)), Vector((0, yt + sh * 0.04, zc + sl * 0.5 + SV["spines"])), 0.012, name="cs", tone=4, subd=0)
            spike(Vector((0, yt, zc - sl * 0.4)), Vector((0, yt + sh * 0.06, zc - sl * 0.5 - SV["spines"])), 0.012, name="cs", tone=4, subd=0)
        if SV.get("cardinal"): spike(Vector((0, yh + sh * 0.45, zc + sl * 0.42)), Vector((0, yh + sh * 0.48, zc + sl * 0.5 + SV["cardinal"])), 0.014, name="card", tone=4, subd=0)
        if SV.get("keel"):
            kr = [section(zc + sl * 0.45 - t * sl * 0.9, 0.004, SV["keel"] * math.sin(math.pi * t) + 0.002, 0.002, yh + sh * 0.5 * 0.95, 0, 0, m=8) for t in [i / 8 for i in range(9)]]
            loft(kr, name="keel", tone=0, subd=1)
        if SV.get("node"): ellipsoid(Vector((0, yh + sh * 0.45, zc + sl * 0.05)), vw * 0.6, sh * SV["node"], sl * 0.15, name="node", tone=0, subd=1)
        for kk in range(int(SV.get("ridge", 0))):
            t = 0.15 + 0.7 * kk / max(1, SV["ridge"] - 1); r = math.sqrt(max(0.02, math.sin(math.pi * t)))
            for s in (-1, 1): spike(Vector((s * vw * r * 0.98, yh, zc + sl * 0.5 - t * sl)), Vector((s * (vw * r + 0.03), yh - 0.01, zc + sl * 0.5 - t * sl - 0.015)), 0.004, name="ridge", tone=4, subd=0)
        for kk in range(int(SV.get("serrate", 0))):
            t = 0.04 + 0.22 * kk / max(1, SV["serrate"] - 1); bt = lerp_arr([[q[0], q[2]] for q in so], t); r = math.sqrt(max(0.02, math.sin(math.pi * t)))
            for s in (-1, 1): spike(Vector((s * vw * r * 0.6, yh - sh * 0.5 * bt * 0.95, zc + sl * 0.5 - t * sl)), Vector((s * vw * r * 0.6, yh - sh * 0.5 * bt * 0.95 - 0.02, zc + sl * 0.5 - t * sl + 0.02)), 0.004, name="ser", tone=4, subd=0)
    Lm = o.get("L", 0.05); budget = 1400 if Lm < 0.012 else 3000 if Lm < 0.04 else 5000
    S.finish(os.path.join(HERE, "a_" + "".join(ch if ch.isalnum() else "_" for ch in name.lower()) + ".json"), target_tris=budget)

for name in want:
    if name not in P: print("SKIP", name); continue
    if P[name].get("chain"): print("SKIP chain", name); continue
    try: build(name, P[name])
    except Exception as e: import traceback; traceback.print_exc(); print("FAIL", name, e)
