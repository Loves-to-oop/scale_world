#!/usr/bin/env python3
"""Writes index.html: a page linking every program (*.html) in this folder, grouped, each with its title and the first sentence of its intro.
Run it again after adding a program; anything not listed in GROUPS lands under "More"."""
import glob, html, re
from pathlib import Path

HERE = Path(__file__).resolve().parent
GROUPS = [
    ("Ten thousand times smaller", "You shrink, or the very small grows, until cells are pebbles.",
     ["scale_world", "proteins", "poles", "melanoma", "backyard", "sink", "glass", "apple", "microbes", "brain", "ear", "throat", "elegans", "drosophila", "vaccine"]),
    ("Space", "Worlds, stars and black holes at real scale.",
     ["solar_system", "globe", "gravity", "catch", "galaxy", "universe", "starship", "sun", "betelgeuse", "blackhole", "stellarhole",
      "galileo_probe", "great_red_spot", "europa", "io", "titan", "mars", "moon_baseball"]),
    ("Deep time", "Life hundreds of millions of years ago, and our closest relatives.",
     ["torridon", "rhynie", "cambrian", "burgess", "devonian", "neanderthals"]),
    ("History", "Real places on real days, from the first towns to the twentieth century.",
     ["catalhoyuk", "eridu", "uruk", "train2500", "london1066", "forge", "medieval_train", "cahokia", "boston1706", "stlouis1800", "etta1910",
      "ws1903", "glen1941", "edwardsville", "time_train", "glencarbon", "fens", "bronze_villager"]),
    ("In your room", "Mixed reality: things at full size where you stand.",
     ["shaft", "mechanics", "giants", "pets", "tech", "homebuilds", "sodabot", "house", "hole", "spring", "stairs", "airport", "blower"]),
    ("Out in the world", "Open land, rivers, woods, and practice.",
     ["i270", "cor", "endless", "float", "wild", "eskabo", "president"]),
]


def info(f):
    s = f.read_text(errors="ignore")[:300000]
    t = re.search(r"<title>(.*?)</title>", s, re.S)
    h = re.search(r"<h1>(.*?)</h1>", s, re.S)
    p = re.search(r'<div id="intro">.*?<p>(.*?)</p>', s, re.S)
    text = lambda x: " ".join(html.unescape(re.sub(r"<[^>]+>", "", x)).split())
    title = text(h.group(1)) if h else (text(t.group(1)) if t else f.stem)
    blurb = text(p.group(1)) if p else ""
    # whole sentences until there are about 100 characters (so "You are 10,000 times smaller: 170 µm tall." gets the next sentence too)
    parts, out = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9])", blurb), ""
    for sent in parts:
        if out and len(out) >= 100:
            break
        out = (out + " " + sent).strip()
    blurb = out if len(out) <= 260 else out[:250].rsplit(" ", 1)[0] + "…"
    return title, blurb


pages = {Path(f).stem: Path(f) for f in glob.glob(str(HERE / "*.html")) if Path(f).name != "index.html"}
groups, seen = [], set()
for name, sub, keys in GROUPS:
    ks = [k for k in keys if k in pages]
    seen.update(ks)
    if ks:
        groups.append((name, sub, ks))
rest = sorted(k for k in pages if k not in seen)
if rest:
    groups.append(("More", "", rest))

cards = []
for name, sub, ks in groups:
    items = []
    for k in ks:
        title, blurb = info(pages[k])
        items.append(f'<a class="card" href="{k}.html"><b>{html.escape(title)}</b><span>{html.escape(blurb)}</span><i>{k}.html</i></a>')
    cards.append(f'<section><h2>{html.escape(name)}</h2>{f"<p class=sub>{html.escape(sub)}</p>" if sub else ""}<div class="grid">{"".join(items)}</div></section>')

(HERE / "index.html").write_text(f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Scale World: the programs</title>
<style>
:root {{ color-scheme: dark; }}
body {{ margin: 0; background: radial-gradient(ellipse at top, #16202c 0%, #0a0d12 60%) fixed; color: #e8eef4; font: 15px/1.5 -apple-system, "Segoe UI", Helvetica, sans-serif; }}
header {{ max-width: 1180px; margin: 0 auto; padding: 48px 24px 8px; }}
h1 {{ margin: 0; font: italic 600 44px/1.1 Georgia, serif; color: #fff1c8; letter-spacing: 0.2px; }}
header p {{ margin: 10px 0 0; color: #a9c6d6; max-width: 720px; }}
#q {{ margin-top: 22px; width: min(420px, 100%); box-sizing: border-box; padding: 10px 14px; border-radius: 10px; border: 1px solid #2c4252; background: #0f161e; color: #e8eef4; font: inherit; }}
#q:focus {{ outline: none; border-color: #8ff0ff; }}
main {{ max-width: 1180px; margin: 0 auto; padding: 0 24px 64px; }}
h2 {{ margin: 40px 0 0; font: 600 13px/1 -apple-system, Helvetica, sans-serif; letter-spacing: 2px; text-transform: uppercase; color: #8ff0ff; border-bottom: 1px solid #22313d; padding-bottom: 10px; }}
.sub {{ margin: 8px 0 0; color: #8aa3b3; font-size: 14px; }}
.grid {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; margin-top: 16px; }}
.card {{ display: flex; flex-direction: column; gap: 6px; padding: 16px 18px; border-radius: 14px; background: linear-gradient(160deg, #141d27, #10161d); border: 1px solid #1f2c37; color: inherit; text-decoration: none; transition: border-color .15s, transform .15s; }}
.card:hover {{ border-color: #8ff0ff; transform: translateY(-2px); }}
.card b {{ font: 600 18px/1.25 Georgia, serif; color: #fff1c8; }}
.card span {{ color: #b9cad6; font-size: 14px; }}
.card i {{ margin-top: auto; padding-top: 4px; font-style: normal; color: #5f7a8b; font-size: 12px; }}
footer {{ max-width: 1180px; margin: 0 auto; padding: 0 24px 40px; color: #5f7a8b; font-size: 13px; }}
</style></head><body>
<header><h1>Scale World</h1>
<p>{len(pages)} programs for the browser and for VR and mixed reality headsets: worlds at true scale, real places at real moments, and living things down to their cells.</p>
<input id="q" type="search" placeholder="Search the programs…" autocomplete="off"></header>
<main>{"".join(cards)}</main>
<footer>Open any program on a computer, or in a Quest browser for VR and mixed reality.</footer>
<script>
const q = document.getElementById("q");
q.addEventListener("input", () => {{ const s = q.value.trim().toLowerCase();
  for (const sec of document.querySelectorAll("section")) {{ let n = 0;
    for (const c of sec.querySelectorAll(".card")) {{ const on = !s || c.textContent.toLowerCase().includes(s); c.style.display = on ? "" : "none"; n += on; }}
    sec.style.display = n ? "" : "none"; }} }});
</script>
</body></html>
""", encoding="utf-8")
print(f"  wrote index.html ({len(pages)} programs)")
