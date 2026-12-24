# make_family.py -- read a family tree GEDCOM and lay it out in 3D for family.html, as a stack of family-line sheets:
# each family line (people descended through their fathers from one surname) has its own vertical sheet; on it, time runs left to right
# (a person at their birth year), children sit just below and after their parents, brothers and sisters in a block hung from one bar.
# A woman stays on her father's sheet; her marriage is a link to her husband's sheet, and their children are on his. Small lines (a few people)
# go on the sheet of the line they married into, beside their spouse. Writes family_data.js. Names, years, places and links only.
#   /tmp/pyenv/bin/python family_data/make_family.py [file.ged]
import re, sys, json, collections
sys.setrecursionlimit(10000)
GED = sys.argv[1] if len(sys.argv) > 1 else "/Users/scottfraundorf/Desktop/geneaology_python/nextjs-genealogy/Cozl_Family_Tree.ged"
OUT = __file__.rsplit("/", 1)[0] + "/family_data.js"
TITLE = sys.argv[2] if len(sys.argv) > 2 else "The Cozl family tree"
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
        if lv == 1 and tag == "NAME" and "raw" not in cur: cur["raw"] = val
        elif lv == 1 and tag == "SEX": cur["sex"] = val
        elif lv == 1 and tag in ("DEAT", "BURI"): cur["dead"] = True
        elif lv == 1 and tag == "FAMS": cur.setdefault("fams", []).append(val)
        elif lv == 1 and tag == "FAMC": cur.setdefault("famc", []).append(val)
        elif lv == 1 and tag == "OCCU": cur.setdefault("occ", val)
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
SAME = {"Cosl": "Cozl", "Kozl": "Cozl", "Bozdek": "Bozdeck"}
def parse_name(raw):   # "Given /Surname (Surname version) 92/ , miller" -> given, surname, occupation
    m = re.match(r"([^/]*)/([^/]*)/?(.*)", raw or "")
    given, sur, rest = (m.group(1), m.group(2), m.group(3)) if m else (raw or "", "", "")
    sur = re.sub(r"\(.*?\)", "", sur); sur = re.sub(r"\d+", "", sur).strip(); given = re.sub(r"\s+", " ", given).strip()
    occ = re.sub(r"^[\s,]+", "", re.sub(r"\b\d{1,3}\b", "", rest)).strip()
    return given, SAME.get(sur, sur), occ
for p in P.values():
    p["given"], p["sur"], occ = parse_name(p.get("raw", "")); p["occ"] = p.get("occ") or occ
    p["name"] = (p["given"] + " " + p["sur"]).strip() or "(no name recorded)"
    p["by"] = year(p.get("BIRT", {}).get("date")); p["dy"] = year(p.get("DEAT", {}).get("date")) or year(p.get("BURI", {}).get("date")); p["est"] = p["by"] is None
# missing birth years, estimated from relatives (a generation ~28 years)
for it in range(12):
    for p in P.values():
        if not p["est"]: continue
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
        if c: p["by"] = round(sum(c) / len(c))
for p in P.values():
    if p["by"] is None: p["by"] = 1850
ids = sorted(P, key=lambda k: P[k]["by"]); idx = {k: i for i, k in enumerate(ids)}; N = len(ids)
FL = [f for f in F.values() if f.get("HUSB") in idx or f.get("WIFE") in idx or any(c in idx for c in f.get("chil", []))]
father, mother, famc = [None] * N, [None] * N, [None] * N
for k, f in enumerate(FL):
    for c in f.get("chil", []):
        if c in idx: father[idx[c]] = idx.get(f.get("HUSB")); mother[idx[c]] = idx.get(f.get("WIFE")); famc[idx[c]] = k
fams_of = [[] for _ in range(N)]
for k, f in enumerate(FL):
    for r in ("HUSB", "WIFE"):
        if f.get(r) in idx: fams_of[idx[f[r]]].append(k)
# family lines: through fathers (or the mother, with no father in the tree)
line = [None] * N
def lineOf(i, d=0):
    if line[i] is None: line[i] = lineOf(father[i], d + 1) if father[i] is not None and d < 60 else (lineOf(mother[i], d + 1) if mother[i] is not None and P[ids[mother[i]]]["sur"] == P[ids[i]]["sur"] and d < 60 else (P[ids[i]]["sur"] or "(no surname)"))
    return line[i]
for i in range(N): lineOf(i)
size = collections.Counter(line); BIG = 10
spouses = [[] for _ in range(N)]
for f in FL:
    h, w = idx.get(f.get("HUSB")), idx.get(f.get("WIFE"))
    if h is not None and w is not None: spouses[h].append(w); spouses[w].append(h)
# each line's sheet: big lines their own; a small line goes onto the sheet of the line its people married into (or descend from)
sheetOfLine = {}
for ln, n in size.items():
    if n >= BIG and not ln.startswith("("): sheetOfLine[ln] = ln
for it in range(6):
    for ln, n in size.items():
        if ln in sheetOfLine: continue
        votes = collections.Counter()
        for i in range(N):
            if line[i] != ln: continue
            for s in spouses[i]:
                if line[s] in sheetOfLine: votes[sheetOfLine[line[s]]] += 1
            for q in (father[i], mother[i]):
                if q is not None and line[q] in sheetOfLine: votes[sheetOfLine[line[q]]] += 1
        if votes: sheetOfLine[ln] = votes.most_common(1)[0][0]
biggest = size.most_common(1)[0][0]
for ln in size:
    sheetOfLine.setdefault(ln, biggest)
sheet = [sheetOfLine[line[i]] for i in range(N)]
# order the sheets: the biggest in the middle, the others by how many marriages join them to it, alternating in front and behind
sheets = sorted(set(sheet), key=lambda s: -sum(1 for i in range(N) if sheet[i] == s))
links = collections.Counter()
for i in range(N):
    for s in spouses[i]:
        if sheet[s] != sheet[i]: links[tuple(sorted((sheet[i], sheet[s])))] += 1
order = [sheets[0]]; rest = sheets[1:]
while rest:
    best = max(rest, key=lambda s: (sum(links[tuple(sorted((s, o)))] for o in order), -rest.index(s))); rest.remove(best)
    if len(order) % 2: order.append(best)
    else: order.insert(0, best)
zOf = {s: k - (len(order) - 1) / 2 for k, s in enumerate(order)}
# rows on each sheet: a descendant chart -- each person, then (just below) their husband or wife, then their children in order of birth, each
# followed by their own families -- so brothers and sisters hang from one bar right under their parents. A husband or wife who belongs to
# another sheet (another big family line) still gets a row here, as a "married" copy linked to where they really are.
row = [None] * N; ghosts = []; nxt = collections.defaultdict(int); DONE = set()
def put(i): row[i] = nxt[sheet[i]]; nxt[sheet[i]] += 1
def fyear(k):
    f = FL[k]; m = year(f.get("mdate")); kids = [P[ids[idx[c]]]["by"] for c in f.get("chil", []) if c in idx]
    return m or (min(kids) - 1 if kids else 9999)
GHOSTED = set()
def partner(i, k):
    f = FL[k]; return idx.get(f.get("WIFE")) if idx.get(f.get("HUSB")) == i else idx.get(f.get("HUSB"))
def placeSpouses(i, depth=0):
    # every husband or wife of i goes right below i (or below i's other marriages), before any children
    sh = sheet[i]
    for k in sorted(fams_of[i], key=fyear):
        sp = partner(i, k)
        if sp is None: continue
        if sheet[sp] == sh:
            if row[sp] is None:
                put(sp)
                if depth < 1: placeSpouses(sp, depth + 1)
        elif (k, sh) not in GHOSTED: GHOSTED.add((k, sh)); ghosts.append({"p": sp, "sh": order.index(sh), "row": nxt[sh], "f": k}); nxt[sh] += 1
def famsOf(i):
    placeSpouses(i)
    for k in sorted(fams_of[i], key=fyear):
        if k in DONE: continue
        DONE.add(k); f = FL[k]; sh = sheet[i]; sp = partner(i, k)
        for c in sorted([idx[c] for c in f.get("chil", []) if c in idx], key=lambda c: P[ids[c]]["by"]):
            if sheet[c] == sh and row[c] is None: visit(c)
        if sp is not None and sheet[sp] == sh: famsOf(sp)
def visit(i): put(i); famsOf(i)
for s in order:
    members = [i for i in range(N) if sheet[i] == s]
    onSheet = lambda q: q is not None and sheet[q] == s
    roots = [i for i in members if not (onSheet(father[i]) or onSheet(mother[i]))]
    for i in sorted(roots, key=lambda i: P[ids[i]]["by"]):
        if row[i] is not None: continue
        if any(sheet[sp] == s and (onSheet(father[sp]) or onSheet(mother[sp])) for sp in spouses[i]): continue   # married in: placed beside their spouse
        visit(i)
    for i in sorted(members, key=lambda i: P[ids[i]]["by"]):
        if row[i] is None: visit(i)
def country(pl):
    pl = (pl or "").lower()
    if not pl: return ""
    if any(k in pl for k in ("usa", "missouri", "illinois", "united states", "st louis", "st. louis", "america", "iowa", "texas", "kansas")): return "US"
    if any(k in pl for k in ("bohem", "czech", "kolovec", "austria", "germany", "bavaria", "plze", "domazl", "europe")): return "CZ"
    return "?"
people = []
for i in range(N):
    p = P[ids[i]]
    people.append({"i": i, "n": p["name"], "g": p["given"], "su": p["sur"], "o": p["occ"], "s": p.get("sex", ""), "b": p["by"], "be": 1 if p["est"] else 0, "d": p["dy"], "dead": 1 if (p.get("dead") or p["dy"]) else 0,
                   "bp": p.get("BIRT", {}).get("place", ""), "dp": (p.get("DEAT") or p.get("BURI") or {}).get("place", ""), "bd": p.get("BIRT", {}).get("date", ""), "dd": (p.get("DEAT") or p.get("BURI") or {}).get("date", ""),
                   "c": country(p.get("BIRT", {}).get("place")) or country((p.get("resi") or [""])[0]), "ln": line[i], "sh": order.index(sheet[i]), "row": row[i], "z": zOf[sheet[i]]})
fams = []
for f in FL:
    h, w = idx.get(f.get("HUSB")), idx.get(f.get("WIFE")); ch = [idx[c] for c in f.get("chil", []) if c in idx]
    fams.append({"h": h, "w": w, "ch": ch, "m": year(f.get("mdate")), "md": f.get("mdate", ""), "mp": f.get("mplace", "")})
rows_per = {s: nxt[s] for s in order}
open(OUT, "w").write("const FAMILY = " + json.dumps({"people": people, "fams": fams, "sheets": order, "rows": [rows_per[s] for s in order], "ghosts": ghosts, "title": TITLE}, ensure_ascii=False) + ";\n")
print("people", N, "families", len(fams), "sheets", len(order), [(s, rows_per[s], sum(1 for i in range(N) if sheet[i] == s)) for s in order])
