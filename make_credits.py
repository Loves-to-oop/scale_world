#!/usr/bin/env python3
# make_credits.py -- one credits page per program, for linking from each program's video description:
#   credits/<program>.html  (e.g. credits/cambrian.html), and credits/index.html listing them.
# Everything here is read from the credit records the programs themselves are built from (models' CREDITS.json, sounds'
# credits.json, the species cards' picture lists, the molecule files), so the pages stay in step with the programs: run it
# after build.py whenever a program's sources change. CC BY 4.0 allows the credit to be given as a link to a page like these
# (section 3(a)(2)); OpenStreetMap asks for "© OpenStreetMap contributors" to be shown with the work itself as well, so
# programs using map data say so in the line to paste into the description (credits/DESCRIPTION_LINES.txt).
import json, re, html
from pathlib import Path

HERE = Path(__file__).parent
OUT = HERE / "credits"
SITE = "https://loves-to-oop.github.io/scale_world/"
E = html.escape

LIC_URL = {
    "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/", "CC BY 3.0": "https://creativecommons.org/licenses/by/3.0/",
    "CC BY 2.5": "https://creativecommons.org/licenses/by/2.5/", "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/",
    "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/", "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
    "CC BY-SA 2.5": "https://creativecommons.org/licenses/by-sa/2.5/", "CC BY-SA 2.0": "https://creativecommons.org/licenses/by-sa/2.0/",
    "CC0 1.0": "https://creativecommons.org/publicdomain/zero/1.0/", "ODbL 1.0": "https://opendatacommons.org/licenses/odbl/1-0/"}
def norm_lic(s):
    s = (s or "").strip().replace("CC-BY", "CC BY").replace("CC Attribution-ShareAlike", "CC BY-SA 4.0").replace("CC Attribution", "CC BY 4.0")
    s = re.sub(r"^CC0( Public Domain)?$", "CC0 1.0", s); s = re.sub(r"^(CC BY(-SA)?)$", r"\1 4.0", s)
    return s
def lic_html(s):
    s = norm_lic(s); u = LIC_URL.get(s)
    if not u: m = re.search(r"(CC BY(?:-SA)? [0-9.]+|CC0 1\.0)", s); u = LIC_URL.get(m.group(1)) if m else None
    return f'<a href="{u}">{E(s)}</a>' if u else E(s)
def a(url, text): return f'<a href="{E(url)}">{E(text)}</a>' if url else E(text)

def title_of(page):
    m = re.search(r"<title>(.*?)</title>", (HERE / page).read_text(encoding="utf-8", errors="ignore")[:4000], re.S)
    return html.unescape(m.group(1).strip()) if m else page

def js_json(src, name):   # const NAME = {...}; written by our own scripts as one JSON literal on one line
    i = src.index(f"const {name} = ") + len(f"const {name} = "); j = src.index("\n", i)
    return json.loads(src[i:j].rstrip().rstrip(";"))

# ---------- the kinds of credit ----------
def models(path, note):
    d = json.loads((HERE / path).read_text(encoding="utf-8")); d = d if isinstance(d, list) else (d.get("models") or d.get("items") or list(d.values()))
    rows = [f"<li><b>{E(m.get('title') or m.get('name'))}</b> by {E(m.get('author', ''))}, {lic_html(m.get('licence') or m.get('license'))}, {a(m.get('url'), 'source')}</li>" for m in d]
    return ("3D models", note, rows)

def sounds(path, note, kinds=None):
    d = json.loads((HERE / path).read_text(encoding="utf-8")); seen, rows = set(), []
    for c in d:
        if kinds is not None and c.get("kind") not in kinds: continue
        key = (c.get("species") or c.get("title"), c.get("author"), c.get("licence"), c.get("url"))
        if key in seen: continue
        seen.add(key); rows.append(f"<li><b>{E(key[0] or '')}</b>: {E(key[1] or '')}, {lic_html(key[2])}, {a(key[3], 'source')}</li>")
    return ("Sound recordings", note, rows)

def pictures(js, note):
    P = js_json((HERE / js).read_text(encoding="utf-8"), "PICS"); rows = []
    for sp, lst in P.items():
        for p in lst:
            cr = p.get("credit", ""); m = re.search(r",\s*((?:CC|Public|public|PD)[^,]*)$", cr)
            who, lic = (cr[:m.start()], m.group(1)) if m else (cr, "")
            rows.append(f"<li><i>{E(sp)}</i> ({E((p.get('kind') or '').lower())}): {E(p.get('cap', ''))}. {E(who)}{', ' + lic_html(lic) if lic else ''}, {a(p.get('page'), 'source')}</li>")
    return ("Pictures on the species cards", note, rows)

PDB = json.loads((HERE / "credits_src" / "pdb_citations.json").read_text(encoding="utf-8"))
def pdb(ids, note, extra=()):
    rows = []
    for i in ids:
        c = PDB[i]; au = c["authors"]; au = ", ".join(au[:3]) + (" et al." if len(au) > 3 else "")
        cite = f"{au} ({c['year']}) {c['ctitle'] or ''}. <i>{E(c['journal'] or '')}</i>" if c.get("ctitle") else E(c["title"])
        rows.append(f"<li><b>{a('https://www.rcsb.org/structure/' + i, 'PDB ' + i)}</b>: {E(c['title'].capitalize())}. Primary citation: {cite}{(', ' + a('https://doi.org/' + c['doi'], 'doi:' + c['doi'])) if c.get('doi') else ''}. {lic_html('CC0 1.0')}</li>")
    return ("Molecular structures", note, list(extra) + rows)

def fixed(head, note, rows): return (head, note, rows)

OSM = fixed("Map data", "Street, building and waterway positions derived from OpenStreetMap.",
            [f"<li>© {a('https://www.openstreetmap.org/copyright', 'OpenStreetMap contributors')}, {lic_html('ODbL 1.0')}</li>"])
MOCAP = fixed("People and motion", "No credit is required for these; given as thanks.",
              ["<li>Bodies: <a href=\"https://www.makehumancommunity.org/\">MakeHuman</a> (assets CC0), built in Blender with MPFB</li>",
               "<li>Motion capture: Carnegie Mellon University Graphics Lab Motion Capture Database, <a href=\"http://mocap.cs.cmu.edu/\">mocap.cs.cmu.edu</a> (the database was created with funding from NSF EIA-0196217); BVH conversion by B. Hahne (cgspeed)</li>"])

GLASS = fixed("Stained glass in the chapel of St Thomas", "Public domain (CC0): no credit is required; given as thanks. Cropped, combined and shaped to the windows.",
              ["<li>The Metropolitan Museum of Art, New York, Open Access (CC0): Grisaille Panel, France, about 1240 (1982.204.2); Scenes from the Life of Saint Nicholas, France, about 1200-1210 (two panels); The Vision of Saint Germain of Paris, Saint-Germain-des-Pr&eacute;s, 1245-47; King Louis IX Carrying the Crown of Thorns, about 1245-48. <a href=\"https://www.metmuseum.org/about-the-met/policies-and-documents/open-access\">metmuseum.org/open-access</a></li>"])

def build_kinds(name):   # the sound kinds a program asks build.py for
    src = (HERE / "build.py").read_text(encoding="utf-8"); m = re.search(name + r"\s*=\s*sound_js\((\{[^}]*\})\)", src)
    return set(eval(m.group(1)))

hole = json.loads((HERE / "notes_hole" / "fossil_photo_credits.json").read_text(encoding="utf-8"))
HOLE = fixed("Fossil photographs", "Resized for this program.",
             [f"<li>{E(t)}: {E(w)}, {lic_html(l)}, {a('https://commons.wikimedia.org/wiki/File:' + t.replace(' ', '_'), 'source')}</li>" for k, t, w, l in hole])

PROGRAMS = {
    "cambrian": [pictures("cambrian.js", "Shown on the species cards, resized; each is labelled as a fossil, a reconstruction or a relative."),
                 sounds("cambrian_data/sounds/credits.json", "Cut, looped and levelled; some filtered.")],
    "devonian": [pictures("devonian.js", "Shown on the species cards, resized; each is labelled as a fossil, a reconstruction or a relative.")],
    "triassic": [pictures("triassic.js", "Shown on the species cards, resized; each is labelled as a fossil, a reconstruction or a relative.")],
    "cor": [models("cor_data/models/CREDITS.json", "Adapted for this program: simplified for VR, scaled and animated."),
            sounds("cor_data/sounds/credits.json", "Cut, looped and levelled."), OSM],
    "fens": [models("bronze_data/models/CREDITS.json", "Adapted for this program: simplified for VR, scaled and animated."),
             sounds("bronze_data/sounds/credits.json", "Cut, looped and levelled."), MOCAP],
    "bronze_villager": [MOCAP],
    "london1066": [MOCAP, GLASS, sounds("london_data/sounds/credits.json", "The sounds of Michaelmas 1285. All are CC0 (public domain): no credit is required; given as thanks. Cut, filtered and levelled.")], "forge": [MOCAP],
    "eridu": [sounds("sounds/credits.json", "Cut and levelled (no other changes). Today's birds of the region stand in for those of the time.", build_kinds("_er_snd, _er_card"))],
    "terqa": [sounds("sounds/credits.json", "Cut and levelled (no other changes). Today's birds of the region stand in for those of the time.", build_kinds("_tq_snd, _tq_card"))],
    "vaccine": [pdb(["7L7K", "1XI4", "2L7B", "1IPC", "4F02", "5GJR", "9N9J", "6Y0G", "7NFX", "7P3D", "8T4F"],
                    "Surfaces made for this program from the atomic coordinates. PDB data are CC0; the depositors are credited as the PDB asks.",
                    ["<li><b>Spike protein with its sugar coat</b>: Sikora M. et al. (2021) <i>PLoS Comput Biol</i> 17:e1008790; data " + a("https://doi.org/10.5281/zenodo.4442942", "Zenodo 10.5281/zenodo.4442942") + ", " + lic_html("CC BY 4.0") + "</li>",
                     "<li><b>Lipid nanoparticle</b>: Trollmann M. F. W. &amp; Böckmann R. A. (2022) <i>Biophys J</i> 121:3927; data " + a("https://doi.org/10.5281/zenodo.7037843", "Zenodo 10.5281/zenodo.7037843") + ", " + lic_html("CC BY 4.0") + "</li>"])],
    "proteins": [pdb(sorted(set(re.findall(r'"id":"([0-9][A-Z0-9]{3})"', (HERE / "proteins.js").read_text(encoding="utf-8")))), "Surfaces made for this program from the atomic coordinates. PDB data are CC0; the depositors are credited as the PDB asks.")],
    "galaxy": [fixed("Star data", "Positions and brightnesses of the stars; Deneb's distance corrected (Schiller &amp; Przybilla 2008).",
                     ["<li>HYG database v4.1, David Nash (astronexus), " + lic_html("CC BY-SA 4.0") + ", " + a("https://github.com/astronexus/HYG-Database", "source") + "</li>"])],
    "hole": [HOLE, fixed("Textures", "No credit is required; given as thanks.", ["<li>Rock and soil textures: <a href=\"https://ambientcg.com/\">ambientCG</a>, CC0</li>"])],
    "drosophila": [fixed("The adult fly's shape", "Surface made from the scan and simplified for VR.",
                         ["<li>Micro-CT scan of <i>Drosophila melanogaster</i>: Katsamenis O. L., De Boose J., Wijnen B. &amp; Thielens A. (2025), " + a("https://doi.org/10.5281/zenodo.14838021", "Zenodo 10.5281/zenodo.14838021") + ", " + lic_html("CC BY 4.0") + "</li>"])],
    "airport": [OSM], "edwardsville": [OSM], "glencarbon": [OSM], "etta1910": [OSM],
    "glen1941": [models("glen1941_data/car/CREDITS.json", "Adapted for this program: scaled, glass made clear, recoloured and merged for the traffic."),
                 sounds("glen1941_data/sounds/credits.json", "Cut, looped, filtered (the optical tracks' mains hum removed) and levelled."), OSM,
                 fixed("Maps and elevations", "The roads, railways, buildings, woods and ponds of 1941 were read off these maps; the elevations are the ground.",
                       ["<li>U.S. Geological Survey topographic maps (public domain), from the USGS Historical Topographic Map Collection: Collinsville 1937, Edwardsville 1950 (air photographs of 1945), Wood River 1948, Monks Mound 1935; Edwardsville 1932 and 1927 (15-minute) for checking</li>",
                        "<li>Elevations: USGS 3D Elevation Program, via the " + a("https://registry.opendata.aws/terrain-tiles/", "AWS Terrain Tiles") + " (public domain)</li>",
                        "<li>Air photographs of Madison County, August-September 1941 (U.S. Department of Agriculture), scanned by the " + a("https://isgs.illinois.edu/", "Illinois State Geological Survey") + ": used only to check the maps; not reproduced</li>"])],
    "boston1706": [MOCAP, sounds("boston1706_data/sounds/credits.json", "Cut, looped, filtered and levelled. None was recorded in Boston: each stands in for a sound of the day (the European herring gull for the American one; a village bell in Poland for the meetinghouse bell)."), OSM,
                   fixed("Maps and elevations", "The streets of 1708, the houses, the shore and the hills were read off or built from these.",
                         ["<li>John Bonner, <i>The Town of Boston in New England</i> (1722): scan by the " + a("https://digitalcollections.nypl.org/", "New York Public Library") + " (public domain)</li>",
                          "<li>Historic shorelines of Boston (1630): " + a("https://www.leventhalmap.org/", "Norman B. Leventhal Map &amp; Education Center") + " at the Boston Public Library, from the cartography of <i>The Atlas of Boston History</i> (2019) (public domain)</li>",
                          "<li>The street names of 1708: <i>Reports of the Record Commissioners of the City of Boston</i>, vol. 8 (public domain)</li>",
                          "<li>Elevations: USGS 3D Elevation Program, via the " + a("https://registry.opendata.aws/terrain-tiles/", "AWS Terrain Tiles") + " (public domain)</li>"])],
}
NEEDS_OSM = {"cor", "airport", "edwardsville", "glencarbon", "etta1910", "glen1941", "boston1706"}

CSS = """body{font:16px/1.55 system-ui,-apple-system,Segoe UI,sans-serif;max-width:860px;margin:32px auto;padding:0 18px;color:#1d1d1b;background:#fbfaf6}
h1{font-size:1.5em;margin-bottom:.2em}h2{font-size:1.15em;margin-top:1.6em;border-bottom:1px solid #ddd8cc;padding-bottom:4px}
.note{color:#5b5852;font-size:.95em}li{margin:.3em 0}a{color:#1d5a8c}.back{font-size:.95em}"""

def page(key, sections):
    t = title_of(key + ".html"); n = sum(len(r) for _, _, r in sections)
    body = "".join(f"<h2>{E(h)}</h2><p class=\"note\">{note}</p><ul>{''.join(rows)}</ul>" for h, note, rows in sections)
    return f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Credits: {E(t)}</title><style>{CSS}</style></head><body>
<p class="back"><a href="../{key}.html">Open the program</a> · <a href="index.html">All credits pages</a></p>
<h1>Credits and licences</h1><p><b>{E(t)}</b></p>
<p class="note">The program and its videos use the works below under their licences ({n} in all). Everything else in it (code, the
procedurally built land, plants, animals and buildings) was made for it. Licence names link to the licence; "source" links to the original.</p>
{body}</body></html>
"""

OUT.mkdir(exist_ok=True); lines, idx = [], []
for key, secs in PROGRAMS.items():
    (OUT / f"{key}.html").write_text(page(key, secs), encoding="utf-8")
    url = f"{SITE}credits/{key}.html"; t = title_of(key + ".html")
    lines.append(f"== {t} ({key}.html)\nCredits and licences: {url}" + ("\nMap data © OpenStreetMap contributors (ODbL): https://www.openstreetmap.org/copyright" if key in NEEDS_OSM else "") + "\n")
    idx.append(f'<li><a href="{key}.html">{E(t)}</a></li>')
(OUT / "index.html").write_text(f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Credits</title><style>{CSS}</style></head><body><h1>Credits and licences, by program</h1><ul>{''.join(idx)}</ul>
<p class="note">Programs not listed use only our own work and public-domain or CC0 material (e.g. ambientCG textures, NASA imagery), which need no credit.</p></body></html>
""", encoding="utf-8")
(OUT / "DESCRIPTION_LINES.txt").write_text("Lines to paste into each video's description.\n\n" + "\n".join(lines), encoding="utf-8")
print(f"wrote {len(PROGRAMS)} credits pages to {OUT}")
