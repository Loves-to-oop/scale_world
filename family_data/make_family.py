# make_family.py -- read the family tree GEDCOM and lay it out in 3D for family.html.
# Time runs along x (each person placed at their birth year); the other two axes (height y, depth z) are worked out by a force layout so that
# spouses sit together, children near their parents, and people alive at the same time do not crowd each other. Writes family_data.js.
# Only names, years, places and family links go into the page: no notes, sources or photos (they name living contributors).
#   /tmp/pyenv/bin/python family_data/make_family.py <file.ged>
import re, sys, json, math, random, collections
import numpy as np
GED = sys.argv[1] if len(sys.argv) > 1 else "/Users/scottfraundorf/Desktop/geneaology_python/nextjs-genealogy/Cozl_Family_Tree.ged"
OUT = __file__.rsplit("/", 1)[0] + "/family_data.js"
L = open(GED, encoding="utf-8-sig", errors="ignore").read().splitlines()
P, F = {}, {}; cur = None; kind = None; tag1 = None
for l in L:
    m = re.match(r"(\d+) (@[^@]+@ )?(\S+) ?(.*)", l)
    if not m: continue
    lv, xr, tag, val = int(m.group(1)), (m.group(2) or "").strip(), m.group(3), m.group(4).strip()
    if lv == 0:
        kind = tag if tag in ("INDI", "FAM") else None
        cur = (P if kind == "INDI" else F).setdefault(xr, {"id": xr}) if kind else None; continue
    if cur is None: continue
    if lv == 1: tag1 = tag
    if kind == "INDI":
        if lv == 1 and tag == "NAME" and "name" not in cur: cur["raw"] = val; cur["name"] = val
        elif lv == 1 and tag == "SEX": cur["sex"] = val
        elif lv == 1 and tag in ("DEAT", "BURI"): cur["dead"] = True
        elif lv == 1 and tag == "FAMS": cur.setdefault("fams", []).append(val)
        elif lv == 1 and tag == "FAMC": cur.setdefault("famc", []).append(val)
        elif lv == 2 and tag == "DATE" and tag1 in ("BIRT", "DEAT", "BURI"): cur.setdefault(tag1, {})["date"] = val
        elif lv == 2 and tag == "PLAC" and tag1 in ("BIRT", "DEAT", "BURI"): cur.setdefault(tag1, {})["place"] = val
        elif lv == 2 and tag == "PLAC" and tag1 == "RESI": cur.setdefault("resi", []).append(val)
    else:
        if lv == 1 and tag in ("HUSB", "WIFE"): cur[tag] = val
        elif lv == 1 and tag == "CHIL": cur.setdefault("chil", []).append(val)
        elif lv == 2 and tag == "DATE" and tag1 == "MARR": cur["mdate"] = val
        elif lv == 2 and tag == "PLAC" and tag1 == "MARR": cur["mplace"] = val
def year(s):
    y = re.findall(r"\d{4}", s or ""); return int(y[-1]) if y else None
def clean(n):   # Ancestry's "(Cozl version)" and stray numbers in names
    n = re.sub(r"\((\w+) version\)", "", n); n = n.replace("/", " "); n = re.sub(r"\s\d{1,3}\b", "", n); return re.sub(r"\s+", " ", n).strip() or "(no name)"
for p in P.values():
    p["name"] = clean(p.get("raw", "")); p["by"] = year(p.get("BIRT", {}).get("date")); p["dy"] = year(p.get("DEAT", {}).get("date")) or year(p.get("BURI", {}).get("date"))
    p["est"] = p["by"] is None
# estimate missing birth years from relatives (a generation ~28 years), repeated until stable
for it in range(12):
    for p in P.values():
        if not p["est"] and it > 0: continue
        c = []
        for fid in p.get("fams", []):
            f = F.get(fid, {}); sp = f.get("WIFE") if f.get("HUSB") == p["id"] else f.get("HUSB")
            if sp in P and P[sp]["by"] and not P[sp]["est"]: c.append(P[sp]["by"])
            for ch in f.get("chil", []):
                if P.get(ch, {}).get("by"): c.append(P[ch]["by"] - 28)
            if year(f.get("mdate")): c.append(year(f["mdate"]) - 24)
        for fid in p.get("famc", []):
            f = F.get(fid, {})
            for par in (f.get("HUSB"), f.get("WIFE")):
                if P.get(par, {}).get("by"): c.append(P[par]["by"] + 28)
            for sib in f.get("chil", []):
                if sib != p["id"] and P.get(sib, {}).get("by") and not P[sib]["est"]: c.append(P[sib]["by"])
        if p["est"] and c: p["by"] = round(sum(c) / len(c))
for p in P.values():
    if p["by"] is None: p["by"] = 1850   # no relatives with dates at all
ids = list(P); idx = {k: i for i, k in enumerate(ids)}; N = len(ids)
X = np.array([P[k]["by"] for k in ids], float)
# --- force layout in the (y, z) plane ---
rng = np.random.default_rng(7); Q = rng.normal(0, 0.4, (N, 2))
edges = []
for f in F.values():
    h, w = f.get("HUSB"), f.get("WIFE")
    if h in idx and w in idx: edges.append((idx[h], idx[w], 0.10, 3.0))   # spouses close
    for ch in f.get("chil", []):
        if ch not in idx: continue
        for par in (h, w):
            if par in idx: edges.append((idx[par], idx[ch], 0.16, 1.0))
        for ch2 in f.get("chil", []):
            if ch2 in idx and ch2 > ch: edges.append((idx[ch], idx[ch2], 0.14, 0.4))   # siblings near each other
E = np.array([(a, b) for a, b, _, _ in edges]); RL = np.array([r for _, _, r, _ in edges]); KW = np.array([k for _, _, _, k in edges])
dxw = np.exp(-np.abs(X[:, None] - X[None, :]) / 30.0)   # people born near the same time repel each other strongly; decades apart, hardly at all
np.fill_diagonal(dxw, 0)
for it in range(1500):
    d = Q[:, None, :] - Q[None, :, :]; r2 = (d ** 2).sum(-1) + 1e-4
    rep = (dxw / r2)[..., None] * d * 0.0009; force = rep.sum(1)
    v = Q[E[:, 1]] - Q[E[:, 0]]; dist = np.linalg.norm(v, axis=1) + 1e-6; s = ((dist - RL) / dist * KW * 0.08)[:, None] * v
    np.add.at(force, E[:, 0], s); np.add.at(force, E[:, 1], -s)
    force -= Q * 0.004   # gently toward the axis
    step = 0.6 * (1 - it / 1500) + 0.05; Q += np.clip(force, -0.05, 0.05) * step
Q -= np.median(Q, 0); Q /= np.percentile(np.abs(Q), 92, axis=0) + 1e-6; Q = np.tanh(Q * 0.9) / np.tanh(0.9)   # spread evenly to about -1..1 (a few outliers pulled in)
def country(pl):
    pl = (pl or "").lower()
    if not pl: return ""
    if any(k in pl for k in ("usa", "missouri", "illinois", "united states", "st louis", "st. louis", "america")): return "US"
    if any(k in pl for k in ("bohem", "czech", "kolovec", "austria", "germany", "bavaria")): return "CZ"
    return "?"
people = []
for k in ids:
    p = P[k]; i = idx[k]
    people.append({"i": i, "n": p["name"], "s": p.get("sex", ""), "b": p["by"], "be": 1 if p["est"] else 0, "d": p["dy"], "dead": 1 if (p.get("dead") or p["dy"]) else 0,
                   "bp": p.get("BIRT", {}).get("place", ""), "dp": (p.get("DEAT") or p.get("BURI") or {}).get("place", ""), "bd": p.get("BIRT", {}).get("date", ""), "dd": (p.get("DEAT") or p.get("BURI") or {}).get("date", ""),
                   "c": country(p.get("BIRT", {}).get("place")) or country((p.get("resi") or [""])[0]), "y": round(float(Q[i, 0]), 4), "z": round(float(Q[i, 1]), 4)})
fams = []
for f in F.values():
    h, w = idx.get(f.get("HUSB")), idx.get(f.get("WIFE")); ch = [idx[c] for c in f.get("chil", []) if c in idx]
    if h is None and w is None and not ch: continue
    fams.append({"h": h, "w": w, "ch": ch, "m": year(f.get("mdate")), "md": f.get("mdate", ""), "mp": f.get("mplace", "")})
json.dump({"people": people, "fams": fams, "title": "The Cozl family tree"}, open(OUT, "w"), ensure_ascii=False)
open(OUT, "w").write("const FAMILY = " + json.dumps({"people": people, "fams": fams, "title": "The Cozl and Fraundorf family tree"}, ensure_ascii=False) + ";\n")
print("people", N, "families", len(fams), "estimated birth years", sum(p["est"] for p in P.values()), "years", int(X.min()), int(X.max()))
print("countries", collections.Counter(p["c"] for p in people))
print("still-undated no-death after 1900:", [p["n"] for p in people if not p["dead"] and p["b"] > 1900][:20])
