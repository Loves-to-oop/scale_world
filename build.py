"""
build.py -- make scale_world.html: one file, opens by double-click, desktop or VR.

    python3 build.py

three.js is inlined (Chrome blocks module imports from file:// pages): its one
export statement becomes `const THREE = {...}`, then scene.js follows.
"""

import re, base64
from pathlib import Path

HERE = Path(__file__).parent
three = (HERE / "three.module.js").read_text(encoding="utf-8")
m = re.search(r"^export \{(.*?)\};\s*$", three, re.M | re.S)
three = three[:m.start()] + "const THREE = {" + ", ".join(
    n.strip() for n in m.group(1).split(",") if n.strip()) + "};\n"


# three.js add-ons (MIT, from three@0.160.0/examples/jsm), each wrapped in its own scope so its names cannot collide with a page's,
# its imports from 'three' read from the inlined THREE object
def addon(name, exports, deps=()):
    src = (HERE / "addons" / name).read_text(encoding="utf-8")
    src = re.sub(r"import\s*\{([^}]*)\}\s*from\s*'three';", lambda m: "const {" + m.group(1) + "} = THREE;", src)
    for dep_file, dep_obj in deps:
        src = re.sub(r"import\s*\{([^}]*)\}\s*from\s*'" + re.escape(dep_file) + "';", lambda m: "const {" + m.group(1) + "} = " + dep_obj + ";", src)
    src = re.sub(r"^export\s*\{[^}]*\};?\s*$", "", src, flags=re.M | re.S)
    src = re.sub(r"^export\s+(function|class|const)", r"\1", src, flags=re.M)
    obj = name.rsplit(".", 1)[0]
    return "const " + obj + " = (() => {\n" + src + "\nreturn { " + ", ".join(exports) + " };\n})();\n"
def gltf_addons():
    return (addon("BufferGeometryUtils.js", ["toTrianglesDrawMode", "mergeGeometries", "mergeVertices"])
          + addon("GLTFLoader.js", ["GLTFLoader"], deps=[("../utils/BufferGeometryUtils.js", "BufferGeometryUtils")])
          + addon("SkeletonUtils.js", ["clone", "retarget"]))
# a file as a base64 data URL, for models and sounds built into a single-file page
# the recorded sounds of a world: the clips of the kinds asked for, as data URLs, and their credits (sounds/credits.json)
def sound_js(kinds):
    import json, html
    cr = [c for c in json.loads((HERE / "sounds" / "credits.json").read_text(encoding="utf-8")) if c["kind"] in kinds]
    src = {}
    for c in cr: src.setdefault(c["kind"], []).append(data_url(HERE / "sounds" / (c["clip"] + ".m4a"), "audio/mp4"))
    seen, cred = set(), []
    for c in cr:
        key = (c["species"], c["author"], c["licence"], c["url"])
        if key not in seen: seen.add(key); cred.append(dict(zip(("species", "author", "licence", "url"), key)))
    js = "const SND_SRC = " + json.dumps(src) + ";\nconst SND_CREDITS = " + json.dumps(cred, ensure_ascii=False) + ";\n" + (HERE / "samples.js").read_text(encoding="utf-8") + "\n"
    rows = "".join('<li>%s: %s, <a href="%s" target="_blank" rel="noopener">source</a>, %s</li>' % (html.escape(c["species"]), html.escape(c["author"]), html.escape(c["url"]), html.escape(c["licence"])) for c in cred)
    card = ('<details class="dim" onclick="event.stopPropagation()" style="margin-top:8px"><summary>Sound recordings: credits and licences</summary>'
            '<p>The birds and animals you hear are real recordings, cut and levelled for this page (no other changes). Today\'s birds of the region stand in for those of the time.</p><ul style="font-size:12px;line-height:1.45">' + rows + '</ul></details>')
    return js, card
def data_url(path, mime):
    return "data:" + mime + ";base64," + base64.b64encode(Path(path).read_bytes()).decode()

PAGE = """<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ten million times bigger</title>
<style>
  html,body{margin:0;height:100%;overflow:hidden;background:#9cc4d8;
    font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
  #intro{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;
    background:rgba(10,30,45,.55);transition:opacity .6s;z-index:3}
  #intro.gone{opacity:0;pointer-events:none}
  .card{max-width:620px;background:rgba(245,250,252,.97);color:#16303d;border-radius:14px;
    padding:24px 28px;box-shadow:0 20px 60px rgba(0,0,0,.4)}
  h1{margin:0 0 6px;font:600 28px "Iowan Old Style",Palatino,Georgia,serif}
  table{border-collapse:collapse;margin:10px 0;font-size:14px}
  td{padding:2px 14px 2px 0} td:nth-child(2),td:nth-child(3){text-align:right}
  kbd{background:#e2edf2;border:1px solid #b9cfd9;border-radius:4px;padding:0 6px;font-size:13px}
  .dim{color:#5a7280;font-size:13px}
  #hud{position:fixed;left:14px;top:12px;z-index:2;background:rgba(10,30,45,.72);color:#e6f3f9;
    padding:10px 14px;border-radius:10px;font-size:13.5px;line-height:1.55;max-width:560px}
  #hud .k{background:rgba(255,255,255,.15);border-radius:4px;padding:0 5px;font-size:12px}
  #hud .dim{color:#a9c6d4;font-size:12.5px}
  #guide{position:fixed;right:14px;top:12px;z-index:2;background:rgba(10,30,45,.72);color:#e6f3f9;
    padding:10px 12px;border-radius:10px;font-size:13px;display:flex;flex-direction:column;gap:4px;min-width:170px}
  #guide button{all:unset;cursor:pointer;padding:3px 6px;border-radius:6px;display:flex;align-items:center;gap:8px}
  #guide button:hover{background:rgba(255,255,255,.15)}
  #guide i{width:10px;height:10px;border-radius:50%;display:inline-block}
  #vr{display:none;position:fixed;right:18px;bottom:18px;z-index:3;padding:12px 20px;
    font:600 15px -apple-system,sans-serif;border:0;border-radius:10px;background:#1d4e66;color:#fff;cursor:pointer}
</style></head><body>
<div id="intro"><div class="card">
  <h1>Ten million times bigger</h1>
  <p>Everything here is its real size multiplied by 10,000,000, so a nanometre becomes a
  centimetre and an atom becomes a grain of sand.</p>
  <table>
    <tr><td>water molecule</td><td>0.28 nm</td><td>2.8 mm</td></tr>
    <tr><td>DNA</td><td>2 nm wide</td><td>2 cm</td></tr>
    <tr><td>ribosome</td><td>21 nm</td><td>21 cm</td></tr>
    <tr><td>virus</td><td>100 nm</td><td>1 m</td></tr>
    <tr><td><b>you</b></td><td><b>170 nm</b></td><td><b>1.7 m</b></td></tr>
    <tr><td>E. coli bacterium</td><td>2 µm</td><td>20 m</td></tr>
    <tr><td>animal cell</td><td>20 µm</td><td>200 m</td></tr>
    <tr><td>human hair</td><td>80 µm</td><td>800 m</td></tr>
  </table>
  <p>Time matters too: water molecules jostle in <b>picoseconds</b>, bacteria swim in
  <b>milliseconds</b>. Press <kbd>[</kbd> <kbd>]</kbd> to slow or speed time; every motion uses
  its measured rate.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move &nbsp;·&nbsp; drag to look &nbsp;·&nbsp;
  <kbd>space</kbd> up, <kbd>C</kbd> down (jetpack) &nbsp;·&nbsp; <kbd>F</kbd> jetpack / walk &nbsp;·&nbsp;
  <kbd>−</kbd><kbd>=</kbd> or scroll: speed &nbsp;·&nbsp; <kbd>shift</kbd> faster</p>
  <p>Time presets: <kbd>0</kbd> light (1 fs per second) &nbsp;·&nbsp; <kbd>1</kbd> water (1 ps per second) &nbsp;·&nbsp; <kbd>2</kbd> bacteria (1 ms) &nbsp;·&nbsp;
  <kbd>3</kbd> motor proteins and muscle (10 ms) &nbsp;·&nbsp; <kbd>N</kbd> fire the nerve</p>
  <p class="dim">One thing is impossible on purpose: visible light's wavelength (400–700 nm) would be
  4–7 m here, far larger than molecules, so you could not actually see them. It is drawn as if you could.</p>
  <p class="dim">click anywhere, or press any key, to begin</p>
</div></div>
<div id="hud"></div>
<div id="guide"></div>
<button id="vr">Enter VR</button>
<script type="module">
__THREE__
__SCENE__
</script></body></html>
"""

out = HERE / "scale_world.html"
out.write_text(PAGE.replace("__THREE__", three)
                   .replace("__SCENE__", (HERE / "scene.js").read_text(encoding="utf-8")),
               encoding="utf-8")
print(f"  wrote {out.name}, {out.stat().st_size // 1024} KB")

# ---- the second page: the solar system with the Earth as a 12-inch globe -------------------------
import base64
img = lambda f: "data:image/jpeg;base64," + base64.b64encode((HERE / "textures" / f).read_bytes()).decode()
SOLAR = """<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>The solar system on a desk</title>
<style>
  html,body{margin:0;height:100%;overflow:hidden;background:#9ec9ec;
    font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
  #intro{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;
    background:rgba(10,30,45,.55);transition:opacity .6s;z-index:3}
  #intro.gone{opacity:0;pointer-events:none}
  .card{max-width:640px;background:rgba(245,250,252,.97);color:#16303d;border-radius:14px;
    padding:24px 28px;box-shadow:0 20px 60px rgba(0,0,0,.4)}
  h1{margin:0 0 6px;font:600 28px "Iowan Old Style",Palatino,Georgia,serif}
  table{border-collapse:collapse;margin:10px 0;font-size:14px}
  td{padding:2px 14px 2px 0} td:nth-child(2),td:nth-child(3){text-align:right}
  kbd{background:#e2edf2;border:1px solid #b9cfd9;border-radius:4px;padding:0 6px;font-size:13px}
  .dim{color:#5a7280;font-size:13px}
  #hud{position:fixed;left:14px;top:12px;z-index:2;background:rgba(10,30,45,.72);color:#e6f3f9;
    padding:10px 14px;border-radius:10px;font-size:13.5px;line-height:1.55;max-width:620px}
  #hud .k{background:rgba(255,255,255,.15);border-radius:4px;padding:0 5px;font-size:12px}
  #hud .dim{color:#a9c6d4;font-size:12.5px}
  #guide{position:fixed;right:14px;top:12px;z-index:2;background:rgba(10,30,45,.72);color:#e6f3f9;
    padding:10px 12px;border-radius:10px;font-size:13px;display:flex;flex-direction:column;gap:3px;min-width:190px}
  #guide .row{display:flex;justify-content:space-between;gap:6px}
  #guide button{all:unset;cursor:pointer;padding:3px 6px;border-radius:6px;display:flex;align-items:center;gap:8px}
  #guide button:hover{background:rgba(255,255,255,.15)}
  #guide button.drive{font-size:12px;color:#ffe9a8}
  #guide i{width:10px;height:10px;border-radius:50%;display:inline-block}
  #vr{display:none;position:fixed;right:18px;bottom:18px;z-index:3;padding:12px 20px;
    font:600 15px -apple-system,sans-serif;border:0;border-radius:10px;background:#1d4e66;color:#fff;cursor:pointer}
</style></head><body>
<div id="intro"><div class="card">
  <h1>The solar system on a desk</h1>
  <p>The Earth is a 12-inch desk globe. Everything else is at its real size and real distance for that
  scale, 1 : 41.8 million, and where it really is in its orbit today.</p>
  <table>
    <tr><td>the Moon</td><td>8.3 cm</td><td>9.2 m away</td></tr>
    <tr><td>the Space Station</td><td></td><td>1 cm above the globe</td></tr>
    <tr><td>the Sun</td><td>33 m</td><td>3.6 km away</td></tr>
    <tr><td>Mars</td><td>16 cm</td><td>1&ndash;9 km</td></tr>
    <tr><td>Jupiter</td><td>3.3 m</td><td>~20 km</td></tr>
    <tr><td>Neptune</td><td>1.2 m</td><td>~105 km</td></tr>
    <tr><td>the speed of light</td><td></td><td><b>7.2 m/s</b></td></tr>
  </table>
  <p>The ground is the plane of the Earth's orbit. Next to the desk an interstate has an exit for
  every planet; each road climbs or dips by how far that planet is above or below the plane today.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;·&nbsp; drag to look &nbsp;·&nbsp; scroll: speed &nbsp;·&nbsp;
  <kbd>F</kbd> jetpack &nbsp;·&nbsp; <kbd>1</kbd>&ndash;<kbd>9</kbd> drive to the Sun or a planet &nbsp;·&nbsp; in the car <kbd>W</kbd>/<kbd>S</kbd> faster / slower, <kbd>E</kbd> out</p>
  <p class="dim">click anywhere, or press any key, to begin</p>
</div></div>
<div id="hud"></div>
<div id="guide"></div>
<button id="vr">Enter VR</button>
<script type="module">
__THREE__
const EARTH_JPG = "__EARTH__", MOON_JPG = "__MOON__";
__SCENE__
</script></body></html>
"""
out2 = HERE / "solar_system.html"
out2.write_text(SOLAR.replace("__THREE__", three).replace("__EARTH__", img("earth.jpg")).replace("__MOON__", img("moon.jpg"))
                     .replace("__SCENE__", (HERE / "solar.js").read_text(encoding="utf-8")), encoding="utf-8")
print(f"  wrote {out2.name}, {out2.stat().st_size // 1024} KB")


# ---- the third page: falling beside the Galileo probe into Jupiter ------------------------------
GAL = """<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Into Jupiter with the Galileo probe</title>
<style>
  html,body{margin:0;height:100%;overflow:hidden;background:#c8b89a;font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
  #intro{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(20,15,10,.55);transition:opacity .6s;z-index:3}
  #intro.gone{opacity:0;pointer-events:none}
  .card{max-width:620px;background:rgba(250,246,238,.97);color:#2b2418;border-radius:14px;padding:24px 28px;box-shadow:0 20px 60px rgba(0,0,0,.4)}
  h1{margin:0 0 6px;font:600 28px "Iowan Old Style",Palatino,Georgia,serif}
  kbd{background:#efe6d6;border:1px solid #d4c4a6;border-radius:4px;padding:0 6px;font-size:13px}
  .dim{color:#7a6a50;font-size:13px}
  #vr{display:none;position:fixed;right:18px;bottom:18px;z-index:3;padding:12px 20px;font:600 15px -apple-system,sans-serif;border:0;border-radius:10px;background:#7a4a1e;color:#fff;cursor:pointer}
</style></head><body>
<div id="intro"><div class="card">
  <h1>Into Jupiter with the Galileo probe</h1>
  <p>7 December 1995. You are falling beside NASA's Galileo probe, 1.5 metres (5 feet) away, under its parachute,
  from the moment it opened until the probe's signal stopped 58 minutes later, 140 km deeper, at 22 times Earth's
  air pressure and 152 &deg;C. It runs in real time; speed it up to see the whole fall.</p>
  <p>The probe carried no camera. What you see is rebuilt from what it measured: the pressure, temperature and
  falling speed, the winds, the thin cloud layers it passed, the fading sunlight, and the radio static of distant lightning.</p>
  <p><kbd>[</kbd> <kbd>]</kbd> time &times;1 to &times;300 &nbsp;&middot;&nbsp; <kbd>space</kbd> pause &nbsp;&middot;&nbsp; <kbd>R</kbd> restart &nbsp;&middot;&nbsp;
  <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move round the probe &nbsp;&middot;&nbsp; drag to look<br>
  In VR: sticks move and turn &nbsp;&middot;&nbsp; <b>A</b>/<b>B</b> time slower/faster &nbsp;&middot;&nbsp; <b>X</b> restart</p>
  <p class="dim">click anywhere, or press any key, to begin</p>
</div></div>
<button id="vr">Enter VR</button>
<script type="module">
__THREE__
__SCENE__
</script></body></html>
"""
out3 = HERE / "galileo_probe.html"
out3.write_text(GAL.replace("__THREE__", three).replace("__SCENE__", (HERE / "galileo.js").read_text(encoding="utf-8")), encoding="utf-8")
print(f"  wrote {out3.name}, {out3.stat().st_size // 1024} KB")


# ---- the fourth page: falling into the Great Red Spot -------------------------------------------
GRS = GAL.replace("<title>Into Jupiter with the Galileo probe</title>", "<title>Into the Great Red Spot</title>")
i0, i1 = GRS.index('<div id="intro">'), GRS.index('<button id="vr">')
GRS = GRS[:i0] + """<div id="intro"><div class="card">
  <h1>Into the Great Red Spot</h1>
  <p>You start 12,000 km above Jupiter's Great Red Spot, a storm wider than the Earth, and fall into its calm centre:
  through the red haze, then the white-out of the ammonia cloud, the ammonium hydrosulfide and water cloud decks,
  and down to its roots, about 300 km below the cloud tops, at ~175 times Earth's air pressure and over 500 &deg;C.
  Your parachute opens at the top of the atmosphere.</p>
  <p>Nothing has ever gone into the spot. This is rebuilt from telescope and spacecraft images, Juno's microwave
  and gravity data, and the physics of the light and air. The approach from space is slowed so you can look.</p>
  <p><kbd>[</kbd> <kbd>]</kbd> time &times;1 to &times;1000 &nbsp;&middot;&nbsp; <kbd>space</kbd> pause &nbsp;&middot;&nbsp; <kbd>R</kbd> restart &nbsp;&middot;&nbsp;
  drag to look (start by looking down) &nbsp;&middot;&nbsp; <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move<br>
  In VR: look down &nbsp;&middot;&nbsp; sticks move and turn &nbsp;&middot;&nbsp; <b>A</b>/<b>B</b> time slower/faster &nbsp;&middot;&nbsp; <b>X</b> restart</p>
  <p class="dim">click anywhere, or press any key, to begin</p>
</div></div>
""" + GRS[i1:]
out4 = HERE / "great_red_spot.html"
out4.write_text(GRS.replace("__THREE__", three).replace("__SCENE__", (HERE / "grs.js").read_text(encoding="utf-8")), encoding="utf-8")
print(f"  wrote {out4.name}, {out4.stat().st_size // 1024} KB")


# ---- the fifth page: a day in Çatalhöyük ---------------------------------------------------------
CAT = """<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>A day in Çatalhöyük, 7000 BC</title>
<style>
  html,body{margin:0;height:100%;overflow:hidden;background:#c8d4d8;font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
  #intro{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(30,22,12,.55);transition:opacity .6s;z-index:3}
  #intro.gone{opacity:0;pointer-events:none}
  .card{max-width:640px;background:rgba(250,244,232,.97);color:#2b2214;border-radius:14px;padding:24px 28px;box-shadow:0 20px 60px rgba(0,0,0,.4)}
  h1{margin:0 0 6px;font:600 28px "Iowan Old Style",Palatino,Georgia,serif}
  kbd{background:#efe2cc;border:1px solid #d4c0a0;border-radius:4px;padding:0 6px;font-size:13px}
  .dim{color:#7a6a50;font-size:13px}
  #vr{display:none;position:fixed;right:18px;bottom:18px;z-index:3;padding:12px 20px;font:600 15px -apple-system,sans-serif;border:0;border-radius:10px;background:#7a5a2e;color:#fff;cursor:pointer}
</style></head><body>
<div id="intro"><div class="card">
  <h1>A day in Çatalhöyük</h1>
  <p>Central Anatolia, about 7000 BC. You live in one of the world's first large towns: several thousand people in
  mud-brick houses packed wall to wall, with no streets. You walk across the roofs, and climb down a ladder through
  a hole in the roof to get into a house.</p>
  <p>Do your chores, talk to your neighbours, and climb into any house: white plastered rooms with ovens, red
  paintings, aurochs horns on the walls, and the family's dead buried under the sleeping platforms.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; <kbd>shift</kbd> run &nbsp;&middot;&nbsp;
  <kbd>E</kbd> act, talk, climb in or out at a roof hatch<br>
  In VR: left stick walk, right stick turn, trigger run, <b>A</b> to act</p>
  <p class="dim">The town plan and the land around it are generated, at the real size and density (add ?seed=2 for another).
  The houses, their insides, the crafts and the landscape follow the excavations. Click to begin.</p>
</div></div>
<button id="vr">Enter VR</button>
<script type="module">
__THREE__
__SCENE__
</script></body></html>
"""
out5 = HERE / "catalhoyuk.html"
out5.write_text(CAT.replace("__THREE__", three).replace("__SCENE__", (HERE / "catal.js").read_text(encoding="utf-8")), encoding="utf-8")
print(f"  wrote {out5.name}, {out5.stat().st_size // 1024} KB")


# ---- the sixth page: baseball on the Moon --------------------------------------------------------
MOON = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Baseball on the Moon</title>").replace("background:#c8d4d8", "background:#05070c")
i0, i1 = MOON.index('<div id="intro">'), MOON.index('<button id="vr">')
MOON = MOON[:i0] + """<div id="intro"><div class="card">
  <h1>Baseball on the Moon</h1>
  <p>Tranquility Dome: a pressurised stadium under a glass dome 440 m across, with the grey Moon outside and the
  Earth in the black sky. Tonight the Shackleton Shadows visit the Tranquility Tides. You are in the stands.</p>
  <p>The Lunar League's answer to low gravity: a ball six times heavier (870 g), so it weighs on the Moon exactly what
  a baseball weighs on Earth. Its extra inertia means slower pitches (~70 mph), and it would barely leave a normal
  bat, so the league swings bats with twice the hitting mass. Every pitch and hit is computed: lunar gravity, the
  dome's air, the bat-ball collision. Fly balls hang for ten seconds or more, fielders leap three metres, runners lope.</p>
  <p><kbd>1</kbd>&ndash;<kbd>4</kbd> change seat &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; <kbd>[</kbd> <kbd>]</kbd> game speed &nbsp;&middot;&nbsp; <kbd>space</kbd> pause<br>
  In VR: look around from your seat &nbsp;&middot;&nbsp; <b>X</b>/<b>Y</b> change seat &nbsp;&middot;&nbsp; <b>A</b>/<b>B</b> game speed &nbsp;&middot;&nbsp; right stick turn</p>
  <p class="dim">click anywhere, or press any key, to begin</p>
</div></div>
""" + MOON[i1:]
MOON = MOON.replace("__SCENE__", 'const EARTH_JPG = "__EARTH__";\n__SCENE__')
out6 = HERE / "moon_baseball.html"
out6.write_text(MOON.replace("__THREE__", three).replace("__EARTH__", img("earth.jpg")).replace("__SCENE__", (HERE / "moonball.js").read_text(encoding="utf-8")), encoding="utf-8")
print(f"  wrote {out6.name}, {out6.stat().st_size // 1024} KB")


# ---- the seventh page: President of the United States --------------------------------------------
PRES = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Mr. or Madam President</title>").replace("background:#c8d4d8", "background:#9ec4e8")
i0, i1 = PRES.index('<div id="intro">'), PRES.index('<button id="vr">')
PRES = PRES[:i0] + """<div id="intro"><div class="card">
  <h1>President of the United States</h1>
  <p>Four years (eight, if re-elected) as President, one representative day each month. Walk the White House:
  the Oval Office, the Cabinet Room, the Situation Room, the Press Briefing Room, the Rose Garden. Take Marine One,
  the motorcade and Air Force One to the Capitol, Camp David, the United Nations, and towns across the country.</p>
  <p>Every day starts with the President's Daily Brief. Then the decisions come, each in the room where it would really
  happen: bills to sign or veto, budget deadlines, court vacancies, strikes, storms, hostages, calls from foreign leaders,
  press questions. They move your approval, your standing with Congress, the economy, the world, and the nation's security.
  The issues are fictional and nonpartisan; the facts about the job are real.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; <kbd>shift</kbd> run &nbsp;&middot;&nbsp; <kbd>E</kbd> act &nbsp;&middot;&nbsp; <kbd>1</kbd>&ndash;<kbd>4</kbd> or click to choose<br>
  In VR: left stick walk (and choose in menus), right stick turn, <b>A</b> act / select</p>
  <p class="dim">Follow the gold marker to your next appointment. Click to begin.</p>
</div></div>
""" + PRES[i1:]
out7 = HERE / "president.html"
out7.write_text(PRES.replace("__THREE__", three).replace("__SCENE__", (HERE / "president.js").read_text(encoding="utf-8")), encoding="utf-8")
print(f"  wrote {out7.name}, {out7.stat().st_size // 1024} KB")


# ---- the eighth page: Cahokia, about 1100 CE --------------------------------------------------------
CAH = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Cahokia, about 1100 CE</title>").replace("background:#c8d4d8", "background:#c8d6dc")
i0, i1 = CAH.index('<div id="intro">'), CAH.index('<button id="vr">')
CAH = CAH[:i0] + """<div id="intro"><div class="card">
  <h1>Cahokia, about 1100 CE</h1>
  <p>The largest city north of Mexico, at its height: perhaps 10,000&ndash;20,000 people in the American Bottom, the wide
  floodplain of the Mississippi across from today's St. Louis. Monks Mound rises 30 m over the Grand Plaza; a hundred more
  earthen mounds, thatched houses by the thousand, posts, plazas and fields spread across the plain.</p>
  <p>Everything is at its real size. Walk the Grand Plaza and climb Monks Mound; go west to the mound groups at East St. Louis
  and across the Mississippi at St. Louis, north to Horseshoe Lake, or east up the bluffs to the Emerald Acropolis, 20 km away.
  The land goes on past the map, generated as you travel.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; <kbd>shift</kbd> run &nbsp;&middot;&nbsp;
  <kbd>&minus;</kbd> <kbd>=</kbd> or scroll: pace (up to very fast, for long trips) &nbsp;&middot;&nbsp; <kbd>F</kbd> fly &nbsp;&middot;&nbsp; <kbd>E</kbd> read about where you are &nbsp;&middot;&nbsp; <kbd>M</kbd> map<br>
  In VR: left stick walk, right stick turn, trigger run, <b>A</b> read, <b>B</b> pace, <b>X</b> travel to a place you have found, <b>Y</b> fly; the map is on your left wrist</p>
  <p class="dim">Mound positions and sizes, the plazas, Woodhenge, the waterways and the outlying centres follow archaeological maps and
  reports; houses and fields follow the excavated densities and house types, placed by a generator. Click to begin.</p>
</div></div>
""" + CAH[i1:]
out8 = HERE / "cahokia.html"
out8.write_text(CAH.replace("__THREE__", three).replace("__SCENE__", (HERE / "cahokia.js").read_text(encoding="utf-8")), encoding="utf-8")
print(f"  wrote {out8.name}, {out8.stat().st_size // 1024} KB")


# ---- the tenth page: a day in the Devonian ------------------------------------------------------
DEV = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>A day in the Devonian</title>").replace("background:#c8d4d8", "background:#c8d6e0")
i0, i1 = DEV.index('<div id="intro">'), DEV.index('<button id="vr">')
DEV = DEV[:i0] + """<div id="intro"><div class="card">
  <h1>A day in the Devonian</h1>
  <p>You are a biologist who has travelled back about 380 million years, to the Late Devonian: the Age of Fishes. The first
  forests are rising along the rivers, Archaeopteris trees up to 25 m tall, though there are still no seeds, flowers or grass and no
  animals bigger than a scorpion on land. In the water: armoured placoderms, early sharks, lungfish, coelacanths, and the lobe-finned
  fishes on their way to becoming land animals, like Tiktaalik.</p>
  <p>You start on the shore of the Miguasha estuary (Quebec). Use 🌍 Travel (T) to go to the Gogo reef (Australia), the rivers of Tiktaalik
  (Arctic Canada), a Baltic delta (Latvia) or Scotland, or click anywhere on the map. Dive with your scuba gear; press <kbd>E</kbd> by any animal or
  plant to examine it. The wrist computer shows the air (oxygen ~18%), the date and time, your depth and your air.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; in the water you swim where you look, <kbd>space</kbd> up, <kbd>C</kbd> down &nbsp;&middot;&nbsp;
  <kbd>shift</kbd> faster &nbsp;&middot;&nbsp; <kbd>&minus;</kbd> <kbd>=</kbd> pace &nbsp;&middot;&nbsp; <kbd>E</kbd> examine &nbsp;&middot;&nbsp; <kbd>F</kbd> fly &nbsp;&middot;&nbsp; <kbd>T</kbd> travel &nbsp;&middot;&nbsp; <kbd>H</kbd> labels &nbsp;&middot;&nbsp; <kbd>M</kbd> sound<br>
  In VR: left stick move, right stick turn (and up / down while swimming), trigger faster, <b>A</b> examine, <b>X</b> pace, <b>Y</b> fly; the computer is on your left wrist</p>
  <div id="together" style="margin:14px 0;padding:12px 14px;border:1px solid #5ac8be;border-radius:12px;background:rgba(90,200,190,.08);cursor:default">
  <b>Explore together</b> &mdash; with someone on another headset or computer: you see each other as divers and hear each other's voices
  from where you stand. Both open this page. One clicks <b>Host</b> and reads out the room code; the other types it and clicks <b>Join</b>. Then both begin (and enter VR).<br>
  <span style="display:inline-block;margin-top:8px">Your name <input id="netName" maxlength="16" placeholder="e.g. Dad" style="width:8em;font:inherit;padding:3px 6px;border-radius:6px;border:1px solid #888"></span>
  &nbsp; <button id="netHost" style="font:inherit;padding:4px 12px;border-radius:8px">Host a room</button>
  &nbsp; or code <input id="netCode" maxlength="4" placeholder="ABCD" style="width:4.5em;text-transform:uppercase;font:inherit;padding:3px 6px;border-radius:6px;border:1px solid #888">
  <button id="netJoin" style="font:inherit;padding:4px 12px;border-radius:8px">Join</button>
  <div id="netStatus" style="margin-top:8px;font-weight:600;color:#2a8a80"></div></div>
  <p class="dim">The sites span about ±5 million years around 380 Ma, as noted on arrival. Plants, animals, air and climate follow the scientific literature;
  colours are unknown and are educated guesses, explained for each species. Click to begin.</p>
</div></div>
""" + DEV[i1:]
DEV = DEV.replace('<script type="module">', "<script>" + (HERE / "peerjs.min.js").read_text(encoding="utf-8").replace("//# sourceMappingURL=peerjs.min.js.map", "") + "</script>\n<script type=\"module\">", 1)   # PeerJS (MIT), for exploring together
out10 = HERE / "devonian.html"
out10.write_text(DEV.replace("__THREE__", three).replace("__SCENE__", (HERE / "devonian_pics.js").read_text(encoding="utf-8") + "\n" + (HERE / "devonian.js").read_text(encoding="utf-8") + "\n" + (HERE / "devonian_net.js").read_text(encoding="utf-8")), encoding="utf-8")
print(f"  wrote {out10.name}, {out10.stat().st_size // 1024} KB")


# ---- the Triassic: the Ischigualasto Formation, Argentina, about 230 million years ago ---------------------------------------------
TRI = DEV.replace("<title>A day in the Devonian</title>", "<title>Ischigualasto: the dawn of the dinosaurs</title>")
i0, i1 = TRI.index('<div id="intro">'), TRI.index('<div id="together"')
TRI = TRI[:i0] + """<div id="intro"><div class="card">
  <h1>Ischigualasto: the dawn of the dinosaurs</h1>
  <p>You are a biologist who has travelled back about 230 million years, to the Late Triassic, in what is now San Juan, Argentina: a
  river valley between mountains, with a seasonal climate, where volcanic ash drifts in now and then. Here live some of the first dinosaurs -
  Herrerasaurus, Eoraptor, Eodromaeus, Panphagia - but they are rare: the plain belongs to herds of beaked rhynchosaurs, to mammal-like
  cynodonts and a big tusked dicynodont, to armoured aetosaurs, and to the great predator Saurosuchus, a relative of crocodiles.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; <kbd>shift</kbd> faster &nbsp;&middot;&nbsp; <kbd>&minus;</kbd> <kbd>=</kbd> pace &nbsp;&middot;&nbsp;
  <kbd>E</kbd> examine &nbsp;&middot;&nbsp; <kbd>F</kbd> fly &nbsp;&middot;&nbsp; <kbd>T</kbd> travel &nbsp;&middot;&nbsp; <kbd>H</kbd> labels &nbsp;&middot;&nbsp; <kbd>M</kbd> sound<br>
  In VR: left stick move, right stick turn, trigger faster, <b>A</b> examine, <b>X</b> pace, <b>Y</b> fly; the computer is on your left wrist</p>
  """ + TRI[i1:]
out_tri = HERE / "triassic.html"
pics_tri = HERE / "triassic_pics.js"
out_tri.write_text(TRI.replace("__THREE__", three).replace("__SCENE__", (pics_tri.read_text(encoding="utf-8") if pics_tri.exists() else "const PIC_DATA = {};") + "\n" + (HERE / "triassic.js").read_text(encoding="utf-8") + "\n" + (HERE / "devonian_net.js").read_text(encoding="utf-8")), encoding="utf-8")
print(f"  wrote {out_tri.name}, {out_tri.stat().st_size // 1024} KB")


# ---- a day in the Cambrian (on the Devonian page's engine: its water, shores, field guide, specimen cards, sound, weather, exploring together)
CAMB = DEV.replace("<title>A day in the Devonian</title>", "<title>A day in the Cambrian</title>").replace("background:#c8d6e0", "background:#c8d0d4")
i0, i1 = CAMB.index('<div id="intro">'), CAMB.index('<div id="together"')
CAMB = CAMB[:i0] + """<div id="intro"><div class="card">
  <h1>A day in the Cambrian</h1>
  <p>You are a biologist who has travelled back about 518 million years, to the Cambrian explosion. You stand on bare land: there are no
  plants anywhere yet, only rock, sand and dark microbial crusts. The sea, just ahead, teems with the animals of the Chengjiang biota:
  trilobites and stranger arthropods, the great-clawed radiodonts, spiny lobopodians, armoured worms, sponges, comb-jelly relatives and
  the first fish.</p>
  <p>You start on the delta coast of Chengjiang (Yunnan, China). Use 🌍 Travel (T) to go to Sirius Passet (Greenland), the first animal
  reefs (Siberia), Emu Bay (Australia) or the Flinders Ranges tidal flats (Australia), or click anywhere on the map. Dive with your scuba
  gear; the field guide labels the animals around you; press <kbd>E</kbd> (or click a label) for a specimen card: what it was, the fossils,
  when it lived, and pictures of the fossils and reconstructions. The wrist computer shows the air (oxygen perhaps ~10%), the time, your depth and your air.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; in the water you swim where you look, <kbd>space</kbd> up, <kbd>C</kbd> down &nbsp;&middot;&nbsp;
  <kbd>shift</kbd> faster &nbsp;&middot;&nbsp; <kbd>&minus;</kbd> <kbd>=</kbd> pace &nbsp;&middot;&nbsp; <kbd>E</kbd> examine &nbsp;&middot;&nbsp; <kbd>F</kbd> fly &nbsp;&middot;&nbsp; <kbd>T</kbd> travel &nbsp;&middot;&nbsp; <kbd>H</kbd> labels &nbsp;&middot;&nbsp; <kbd>M</kbd> sound<br>
  In VR: left stick move, right stick turn (and up / down while swimming), trigger faster, <b>A</b> examine, <b>X</b> pace, <b>Y</b> fly; the computer is on your left wrist</p>
  """ + CAMB[i1:]
import json as _json, html as _html
_csc = _json.loads((HERE / "cambrian_data" / "sounds" / "credits.json").read_text(encoding="utf-8"))
_csrows = "".join('<li>%s: %s, <a href="%s" target="_blank" rel="noopener">source</a>, %s</li>' % (_html.escape(c.get("title", c["clip"])[:70]), _html.escape(c.get("author", "")), _html.escape(c.get("url", "")), _html.escape(c.get("licence", ""))) for c in _csc)
CAMB = CAMB.replace('<p class="dim">', '<details class="dim" onclick="event.stopPropagation()"><summary>Sound recordings: credits and licences</summary><p style="font-size:12px">Real recordings of wind, surf, rain, thunder, a stream and the sea from under water (no animal sounds: none is known from the Cambrian), cut, filtered and levelled for this page.</p><ul style="font-size:12px;line-height:1.45">' + _csrows + '</ul></details>\n  <p class="dim">', 1)
CAMB = CAMB.replace("The sites span about ±5 million years around 380 Ma, as noted on arrival.", "Chengjiang, Sirius Passet and the reefs are about 518 million years old; Emu Bay is a few million years younger, as noted on arrival.")
out9 = HERE / "cambrian.html"
pics_c = HERE / "cambrian_pics.js"
out9.write_text(CAMB.replace("__THREE__", three).replace("__SCENE__", (pics_c.read_text(encoding="utf-8") if pics_c.exists() else "const PIC_DATA = {};") + "\nconst SCULPT_DATA = " + _json.dumps({q.stem: _json.loads(q.read_text(encoding="utf-8")) for q in sorted((HERE / "cambrian_data" / "sculpt").glob("*.json"))}) + ";\nconst CAMB_SOUNDS = " + _json.dumps({p.stem: data_url(p, "audio/mp4") for p in sorted((HERE / "cambrian_data" / "sounds").glob("*.m4a"))}) + ";\n" + (HERE / "cambrian.js").read_text(encoding="utf-8") + "\n" + (HERE / "devonian_net.js").read_text(encoding="utf-8")), encoding="utf-8")
print(f"  wrote {out9.name}, {out9.stat().st_size // 1024} KB")


# ---- the eleventh page: a train journey, London to Rome, 1250 -----------------------------------
MT = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>London to Rome by train, 1250</title>").replace("background:#c8d4d8", "background:#c8d6dc")
i0, i1 = MT.index('<div id="intro">'), MT.index('<button id="vr">')
MT = MT[:i0] + """<div id="intro"><div class="card">
  <h1>London to Rome, summer 1250</h1>
  <p>A comfortable train (sleeping cars, a dining car, a lounge, and an observation car with an open platform at the back) travels
  from London to Rome in the year 1250. No one outside can see it. You see what they saw: Old St Paul's and London Bridge with its houses,
  pilgrims on the road to Canterbury, the Channel, Amiens Cathedral half built among cranes, Notre-Dame just finished and the new
  Sainte-Chapelle, the Champagne fair town of Troyes, Lyon where the pope is living, the Alps over the Mont Cenis pass, the tower houses
  of Tuscany, and Rome among its ruins.</p>
  <p>Walk through the cars; watch from the windows or the rear platform. Between the towns: villages, strip fields, haymaking, windmills,
  castles, monasteries, shepherds, carts and pilgrims, by region.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; <kbd>&minus;</kbd> <kbd>=</kbd> train speed &nbsp;&middot;&nbsp; <kbd>N</kbd> next town &nbsp;&middot;&nbsp; <kbd>P</kbd> stop / go &nbsp;&middot;&nbsp;
  <kbd>E</kbd> sleep in a berth (until morning), or read the map in the lounge<br>
  In VR: left stick walk, right stick turn, <b>A</b> sleep / map, <b>B</b> faster, <b>X</b> slower, <b>Y</b> next town</p>
  <p class="dim">Landmarks stand where they stood and as they were in 1250 (built, half built, or not yet begun), from historians' accounts and Matthew Paris's
  itinerary map of about 1250. The countryside between is generated by region. Click to begin.</p>
</div></div>
""" + MT[i1:]
out11 = HERE / "medieval_train.html"
out11.write_text(MT.replace("__THREE__", three).replace("__SCENE__", (HERE / "medieval_train.js").read_text(encoding="utf-8")), encoding="utf-8")
print(f"  wrote {out11.name}, {out11.stat().st_size // 1024} KB")


# ---- the twelfth page: the time train, one year every second ------------------------------------
TT = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>The time train: one year a second</title>").replace("background:#c8d4d8", "background:#c8d6e0")
i0, i1 = TT.index('<div id="intro">'), TT.index('<button id="vr">')
TT = TT[:i0] + """<div id="intro"><div class="card">
  <h1>The time train</h1>
  <p>A comfortable long-distance train leaves the present and runs back through time at exactly <b>one year every second</b>. It covers 25 m of track a second,
  so the land beside the line is a timeline: each spot belongs to one year, with a sign at every year, boards for events, and the buildings, vehicles, people,
  plants, animals and ice of that year. Look back and you see the more recent past; look ahead, the older.</p>
  <p>The line follows a river valley like the Hudson. Going back: modern towns, the mid-century, steam and the rails' beginning in 1851 (before that, no rails),
  colonial farms and sloops, Henry Hudson in 1609, Lenape villages, the first farmers, Clovis hunters, mammoths and mastodons, the great ice sheet at its height
  20,000 years ago (six hours away), and at the end of the line, two years of travel away, the dinosaurs' last day.</p>
  <p>The itinerary on every car's front wall gives the arrival time of each stop at a year a second.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; <kbd>N</kbd> jump to the next stop &nbsp;&middot;&nbsp; <kbd>P</kbd> pause &nbsp;&middot;&nbsp;
  <kbd>E</kbd> in a roomette berth: sleep eight hours (28,800 years)<br>
  In VR: left stick walk, right stick turn, <b>A</b> sleep / next stop info, <b>Y</b> jump to the next stop</p>
  <p class="dim">Events are real; the scenery is generated by era, more general the further back you go. Click to begin.</p>
</div></div>
""" + TT[i1:]
out12 = HERE / "time_train.html"
out12.write_text(TT.replace("__THREE__", three).replace("__SCENE__", (HERE / "time_train.js").read_text(encoding="utf-8")), encoding="utf-8")
print(f"  wrote {out12.name}, {out12.stat().st_size // 1024} KB")


# ---- the thirteenth page: London and Westminster on Christmas Day 1066 -----------------------------
LN = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>London, Christmas Day 1066: the crowning of William</title>").replace("background:#c8d4d8", "background:#b8bcc0").replace("#intro.gone{", "#intro{overflow-y:auto;align-items:flex-start;padding:16px 0;box-sizing:border-box} #intro .card{margin:auto} #intro.gone{", 1)
i0, i1 = LN.index('<div id="intro">'), LN.index('<button id="vr">')
LN = LN[:i0] + """<div id="intro"><div class="card">
  <h1>London, Christmas Day 1066</h1>
  <p>Ten weeks after Hastings, William, duke of Normandy, is crowned king in Edward the Confessor's new abbey at Westminster.
  Walk the real ground as it was: Thorney Island between the Tyburn's mouths, the abbey with its unfinished nave, the Strand past the fields
  over abandoned Lundenwic, Fleet Street and Ludgate, the Roman wall, St Paul's, Cheapside and the Saxon lanes, the hithes, the timber
  London Bridge, and burnt Southwark. Go into the houses.</p>
  <p>From 10:00 the coronation unfolds as the chroniclers tell it: the procession, the questions in French and English, the great shout,
  the guards setting fire to the houses outside, the congregation fleeing, and the crowning by Archbishop Ealdred.</p>
  <p>Or choose <b>a market day</b> a few days earlier (Christmas Day was a holy day, when trading was forbidden): stalls along Cheapside, butchers at the
  Shambles and in Eastcheap, fish at the hithes, pigs and sheep driven in. Carry a purse of silver pennies and buy at the stalls; on either day,
  drink at an alehouse, sit in the king's hall, or hire a boatman on the river.</p>
  <p><b>Choose who you are</b>: a time traveller (unseen, with field notes), a comb-maker of Bread Street, an alewife of Eastcheap, a Southwark fisherman whose
  house was burned last month, or an English thegn. Each has a home, a household and a day of the time's ordinary work (press <kbd>E</kbd> at home), and people
  treat you by your rank: greetings, bows, Norman guards, doors closed to you. The world stays open: go anywhere.</p>
  <p>Around London: the Domesday villages (Islington, St Pancras, Stepney, Kensington, Chelsea, Battersea, Bermondsey and more) with their farms, open fields in strips,
  meadows, woods, water mills and the Roman roads; ploughing, threshing and herding; and on the Thames, ships from Rouen and Flanders below the bridge, barges and boats above it.</p>
  <p>Or go forward to <b>summer 1100</b>, a generation after the Conquest: the White Tower finished, Baynard's Castle and Montfichet's Tower in the west of
  the City, William Rufus's Westminster Hall, the new St Paul's rising after the fire of 1087, St Mary-le-Bow, the abbey's nave complete, Southwark rebuilt,
  and the harvest beginning on Lammas Day.</p>
  <p>Or to <b>Michaelmas 1285</b>, under Edward I, on an autumn market day: London Bridge in stone, lined with houses; Old St Paul's with its great spire and its Gothic choir building; Henry III's Gothic abbey joined to the old nave; the whitewashed Tower in its new concentric walls and moat; the friaries, the Temple, the Guildhall and the Great Conduit; Southwark, Smithfield, the Strand and Clerkenwell.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; <kbd>E</kbd> read a marker, a person, or go into a house &nbsp;&middot;&nbsp;
  <kbd>N</kbd> next moment &nbsp;&middot;&nbsp; <kbd>T</kbd> time speed &nbsp;&middot;&nbsp; <kbd>L</kbd> markers &nbsp;&middot;&nbsp; <kbd>F</kbd> fly &nbsp;&middot;&nbsp; <kbd>G</kbd> graphics quality<br>
  In VR: left stick walk, right stick turn, <b>A</b> read / go in, <b>B</b> next place, <b>X</b> next moment, <b>Y</b> time speed</p>
  <p><b>Mixed reality</b> (Quest 3): your own room becomes the inside of a timber house on the Strand. Its oak frame and thatch go over your walls and ceiling (your floor and furniture stay visible), your windows look out on the Strand, and your door becomes the house door: open it, step onto the threshold, and you are outside in VR to explore London. Press A at the house door to come home.</p>
  <p class="dim">The people near you are MakeHuman bodies (CC0) dressed after the evidence for each date: for 1066 the Bayeux Tapestry, Owen-Crocker's
  <i>Dress in Anglo-Saxon England</i> and late Saxon London finds; for 1285 the Museum of London's excavated textiles, shoes and dress accessories and
  13th-century pictures such as the Maciejowski Bible (notes in london_data/people/DRESS.md). Their movements are motion capture of modern people
  (Carnegie Mellon University). Further off, people are simpler figures in the same colours. <a href="credits/london1066.html" target="_blank" rel="noopener">Credits</a></p>
  <p class="dim">Every marker says whether a thing is <b>known</b> (archaeology, records), <b>inferred</b> (place known, form guessed), or <b>typical</b> (a stand-in where
  what stood is unknown). The places on the guide list are all open from the start. Click to begin.</p>
</div></div>
""" + LN[i1:]
out13 = HERE / "london1066.html"
# photographs of 13th-century stained glass for the bridge chapel (the Met, Open Access, CC0), shaped to the windows: london_data/chapel
_lnph_glass = ("const LN_GLASS = " + _json.dumps({p.stem: data_url(p, "image/jpeg") for p in sorted((HERE / "london_data" / "chapel").glob("*.jpg"))}) + ";\n") if list((HERE / "london_data" / "chapel").glob("*.jpg")) else ""
_lnph = _lnph_glass + "const LN_PH = {" + ",".join(f'{k}: ["{img("ln_" + k + ".jpg")}", "{img("ln_" + k + "_n.jpg")}"]' for k in ["thatch", "plaster", "plank", "rock", "siding", "ground"]) + "};\n"
# the detailed people near you (london_people.js): MakeHuman bodies dressed for 1066 and 1285, built by london_data/people/src
_lpjs = (gltf_addons() + addon("meshopt_decoder.js", ["MeshoptDecoder"]) + "const LP_MODELS = " + _json.dumps({p.stem: data_url(p, "model/gltf-binary") for p in sorted((HERE / "london_data" / "people").glob("*.glb"))}) + ";\n"
         + (HERE / "london_people.js").read_text(encoding="utf-8")) if list((HERE / "london_data" / "people").glob("*.glb")) else ""
# the sounds of 1285 (london_sound.js), in their own file, fetched after you start (so the page loads no slower); all CC0 (london_data/sounds/credits.json)
_lsd = HERE / "london_data" / "sounds"
if (_lsd / "credits.json").exists():
    _lsc = _json.loads((_lsd / "credits.json").read_text(encoding="utf-8")); _lss = {}
    for c in _lsc: _lss.setdefault(c["kind"], []).append(data_url(_lsd / (c["clip"] + ".m4a"), "audio/mp4"))
    (_lsd / "sounds1285.js").write_text("var LN_SOUNDS = " + _json.dumps(_lss) + ";\nif (typeof lsLoaded === 'function') lsLoaded();\n", encoding="utf-8")
out13.write_text(LN.replace("__THREE__", three).replace("__SCENE__", _lnph + (HERE / "london1066.js").read_text(encoding="utf-8") + "\n" + (HERE / "london_sound.js").read_text(encoding="utf-8") + "\n" + _lpjs), encoding="utf-8")
print(f"  wrote {out13.name}, {out13.stat().st_size // 1024} KB")

# St. Louis, 1800
SL = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>St. Louis, May 1800: the French village on the Mississippi</title>").replace("background:#c8d4d8", "background:#c4c8c0").replace("#intro.gone{", "#intro{overflow-y:auto;align-items:flex-start;padding:16px 0;box-sizing:border-box} #intro .card{margin:auto} #intro.gone{", 1)
i0, i1 = SL.index('<div id="intro">'), SL.index('<button id="vr">')
SL = SL[:i0] + """<div id="intro"><div class="card">
  <h1>St. Louis, 20 May 1800</h1>
  <p>Thirty-six years after Pierre Laclède and the 14-year-old Auguste Chouteau cleared the site, St. Louis is the capital of Spanish
  Upper Louisiana and the fur-trading town of the Missouri: about a thousand people, French in speech and ways, a quarter of them enslaved,
  on a limestone terrace above the Mississippi. Walk its three long streets (La Grande Rue, the Rue de l'Église, the Rue des Granges)
  between houses of upright logs with galleries all round, each behind its picket fence; the log church of 1776, the Chouteaus' walled
  stone house, the Government House flying the flag of Spain, the stone tower of 1780 on the hill; down to the landing and the keelboats;
  out to Chouteau's mill and pond, the long strips of the common fields, and the great mound north of the town.</p>
  <p>It is a Rogation day: after early Mass the parish walks in procession to bless the fields. Later a keelboat leaves for the Missouri
  and its crew hauls it upstream on the towline; a party of Osage comes to see the Chouteaus; in the evening there is a dance. At the
  fur press, the smithy, the mill, a bake oven and a house going up you can watch the work and read about each part.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; shift run &nbsp;&middot;&nbsp; <kbd>−</kbd> <kbd>=</kbd> pace &nbsp;&middot;&nbsp; <kbd>E</kbd> read a marker or ask about a person &nbsp;&middot;&nbsp;
  <kbd>N</kbd> next moment &nbsp;&middot;&nbsp; <kbd>T</kbd> time speed &nbsp;&middot;&nbsp; <kbd>L</kbd> markers &nbsp;&middot;&nbsp; <kbd>F</kbd> fly &nbsp;&middot;&nbsp; <kbd>M</kbd> map<br>
  In VR: left stick walk, right stick turn, trigger run, <b>A</b> read, <b>B</b> next place, <b>X</b> next moment, <b>Y</b> time speed</p>
  <p class="dim">The town plan, the church, the Chouteau house, the tower, the mill and the mounds are placed from the records; most houses
  and the day's events are typical of the time, and every marker says how well a thing is known. Click to begin.</p>
</div></div>
""" + SL[i1:]
out15 = HERE / "stlouis1800.html"
out15.write_text(SL.replace("__THREE__", three).replace("__SCENE__", (HERE / "stlouis1800.js").read_text(encoding="utf-8")), encoding="utf-8")
print(f"  wrote {out15.name}, {out15.stat().st_size // 1024} KB")

# Eridu, about 4500 BC
ER = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Eridu, about 4500 BC: the temple town of the Ubaid</title>").replace("background:#c8d4d8", "background:#d8ccb4").replace("#intro.gone{", "#intro{overflow-y:auto;align-items:flex-start;padding:16px 0;box-sizing:border-box} #intro .card{margin:auto} #intro.gone{", 1)
i0, i1 = ER.index('<div id="intro">'), ER.index('<button id="vr">')
ER = ER[:i0] + """<div id="intro"><div class="card">
  <h1>Eridu, about 4500 BC</h1>
  <p>At the southern edge of Mesopotamia, where the river met the great reed marshes at the head of the Gulf, Eridu was one of the first
  towns: the place the Sumerians later believed kingship first came down from heaven, the city of Enki, lord of the sweet waters. This is
  the late Ubaid period, more than a thousand years before writing. Walk up to the temple on its platform (the seventh of eighteen temples
  built one over another) and into its hall, where fish were offered; through the town of mud-brick houses and reed huts; out along the
  river and canals, through the barley harvest and the date groves, into the marsh and to the desert's edge.</p>
  <p>See how people lived and worked: potters with the slow wheel and the kiln, brick-makers, reapers with sickles of fired clay, cattle
  threshing, boat-builders binding reeds and coating them with bitumen, fishermen, women spinning, weaving and grinding grain. Go into the
  houses (E at a door). The country round the town is generated; the temple and its offerings, the cemetery and the crafts are from the
  excavations.</p>
  <p>Listen as you go: sparrows, crows, swifts and hoopoes in the town, querns grinding grain in the yards, potters slapping clay, sickles in
  the barley, cattle, sheep, goats and dogs; reed warblers, francolins, herons, egrets and kingfishers by the water, and the frogs' chorus at
  dusk; crickets, jackals and owls at night. The birds and animals are real recordings (credits below). Each sound comes from where it is;
  indoors the outside is muffled.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; shift run &nbsp;&middot;&nbsp; <kbd>−</kbd> <kbd>=</kbd> pace &nbsp;&middot;&nbsp; <kbd>E</kbd> read, ask, go in &nbsp;&middot;&nbsp;
  <kbd>N</kbd> next moment &nbsp;&middot;&nbsp; <kbd>T</kbd> time speed &nbsp;&middot;&nbsp; <kbd>L</kbd> markers &nbsp;&middot;&nbsp; <kbd>F</kbd> fly &nbsp;&middot;&nbsp; <kbd>M</kbd> map<br>
  In VR: left stick walk, right stick turn, trigger run, <b>A</b> read / go in, <b>B</b> next place, <b>X</b> next moment, <b>Y</b> time speed</p>
  <p class="dim">After Safar, Mustafa and Lloyd's excavations at Eridu (1946-49) and work on Ubaid villages, crafts, boats and environment. Much
  is unknown (above all, how people dressed and how the town was laid out): every marker says whether a thing is known, inferred, or
  typical. Click to begin.</p>
</div></div>
""" + ER[i1:]
out16 = HERE / "eridu.html"
_er_snd, _er_card = sound_js({"sparrow", "crow", "hoopoe", "swift", "warbler", "francolin", "heron", "egret", "kingfisher", "beeeater", "frogs", "frog", "owl", "jackal", "crickets", "sheep", "goat", "cow", "dog", "donkey", "palms", "lapping"})
ER = ER.replace("typical. Click to begin.</p>", "typical. Click to begin.</p>" + _er_card, 1)
out16.write_text(ER.replace("__THREE__", three).replace("__SCENE__", _er_snd + (HERE / "eridu.js").read_text(encoding="utf-8")), encoding="utf-8")
print(f"  wrote {out16.name}, {out16.stat().st_size // 1024} KB")

# Uruk, about 3200 BC
UR = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Uruk, about 3200 BC: the first city</title>").replace("background:#c8d4d8", "background:#d8ccb4").replace("#intro.gone{", "#intro{overflow-y:auto;align-items:flex-start;padding:16px 0;box-sizing:border-box} #intro .card{margin:auto} #intro.gone{", 1)
i0, i1 = UR.index('<div id="intro">'), UR.index('<button id="vr">')
UR = UR[:i0] + """<div id="intro"><div class="card">
  <h1>Uruk, about 3200 BC</h1>
  <p>At its height in the Late Uruk period, Uruk was the largest city in the world: about 250 hectares, perhaps 25,000 to 50,000 people,
  in the flat irrigated plain of southern Mesopotamia. Here writing was invented, to keep the accounts of its great institutions. Climb
  the stair of the Anu terrace to the White Temple, shining with whitewash; walk east to Eanna, the precinct of the goddess Inanna, with
  halls up to 80 metres long and columns covered in mosaics of coloured clay cones; through streets of mud-brick houses and along the
  canals that ran through the city; out to the river, the fields at harvest, the palm groves, villages and marshes.</p>
  <p>See how people lived and worked: potters turning out bowls by the thousand, brick-makers, reapers, boatmen, weavers. Go into the houses
  (E at a door). The White Temple and the buildings of Eanna follow the excavated plans; the rest of the city and the country round it
  are generated, following what is known of the time.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; shift run &nbsp;&middot;&nbsp; <kbd>−</kbd> <kbd>=</kbd> pace &nbsp;&middot;&nbsp; <kbd>E</kbd> read, ask, go in &nbsp;&middot;&nbsp;
  <kbd>N</kbd> next moment &nbsp;&middot;&nbsp; <kbd>T</kbd> time speed &nbsp;&middot;&nbsp; <kbd>L</kbd> markers &nbsp;&middot;&nbsp; <kbd>F</kbd> fly &nbsp;&middot;&nbsp; <kbd>M</kbd> map<br>
  In VR: left stick walk, right stick turn, trigger run, <b>A</b> read / go in, <b>B</b> next place, <b>X</b> next moment, <b>Y</b> time speed</p>
  <p class="dim">After the German excavations at Uruk-Warka since 1912 and the study of its first tablets, seals and surveys. Much is
  unknown (above all, the city's plan outside the sacred districts and how people dressed): every marker says whether a thing is known,
  inferred, or typical. Click to begin.</p>
</div></div>
""" + UR[i1:]
out17 = HERE / "uruk.html"
out17.write_text(UR.replace("__THREE__", three).replace("__SCENE__", (HERE / "uruk.js").read_text(encoding="utf-8")), encoding="utf-8")
print(f"  wrote {out17.name}, {out17.stat().st_size // 1024} KB")

# Practise replacing the blower motor of a 2018 Nissan Sentra
BL = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Practise: replacing the blower motor on a 2018 Nissan Sentra</title>").replace("background:#c8d4d8", "background:#b8d0e4")
i0, i1 = BL.index('<div id="intro">'), BL.index('<button id="vr">')
BL = BL[:i0] + """<div id="intro"><div class="card">
  <h1>Replace the blower motor</h1>
  <p>A practice run, at full size, of replacing the heater and air-conditioning blower motor on your 2018 Nissan Sentra (built 12/17;
  the same part and job as every 2013-2019 Sentra). The car is on the driveway, your tools and parts on the bench in the garage.</p>
  <p>You go through the whole job: working out from what the fan does whether it is really the motor (or a fuse, or the resistor),
  what to buy and where, then each step safely: trim panel and glove box out, battery disconnected, old motor out, new one in, test,
  and everything back together. Click the glowing parts to do each step; the panel says what to do and why.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; click to act &nbsp;&middot;&nbsp; <kbd>C</kbd> crouch &nbsp;&middot;&nbsp; <kbd>G</kbd> go to the spot &nbsp;&middot;&nbsp; <kbd>N</kbd> next step<br>
  In VR: left stick walk, right stick turn, point and pull the trigger to act, <b>A</b> go to the spot, <b>B</b> next step. Kneel for the under-dash steps.</p>
  <p class="dim">Follows the Nissan service manual for the 2013-2019 Sentra and parts-supplier guides. The car's parts are simplified, and
  screw counts may differ slightly on your car: count them as you go. Click to begin.</p>
</div></div>
""" + BL[i1:]
out18 = HERE / "blower.html"
out18.write_text(BL.replace("__THREE__", three).replace("__SCENE__", (HERE / "blower.js").read_text(encoding="utf-8")), encoding="utf-8")
print(f"  wrote {out18.name}, {out18.stat().st_size // 1024} KB")

# An Earth-mass black hole in a living room
BH = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>A black hole with the mass of the Earth, in the living room</title>").replace("background:#c8d4d8", "background:#1a1612")
i0, i1 = BH.index('<div id="intro">'), BH.index('<button id="vr">')
BH = BH[:i0] + """<div id="intro"><div class="card">
  <h1>A black hole in the living room</h1>
  <p>In the middle of the room floats a black hole with the mass of the Earth. Its event horizon has a radius of 8.87 mm, so it is 1.77 cm across: a marble.
  Around it you see the room bent by its gravity, and its black shadow, bigger than the horizon. Walk up to it and watch your own clock fall
  behind "map time", the time of a clock far away; a ladder of clocks shows time slowing toward the horizon.</p>
  <p>Buttons on the coffee table drop a marble into it, set dust orbiting, and fire a laser past it, all in slow motion, because at this
  scale everything happens in nanoseconds. Everything is computed from general relativity. One rule is broken on purpose: the room, its air
  and you stay put. The panel says what would really happen.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; mouse wheel: move along your gaze &nbsp;&middot;&nbsp; click the buttons &nbsp;&middot;&nbsp; <kbd>M</kbd> magnifier<br>
  In VR: left stick walk, right stick turn, point at a button and pull the trigger; lean in to look closely.</p>
  <p class="dim">Schwarzschild spacetime: clock rates sqrt(1 - rs/r), radial infall and circular orbits exact, light paths from Binet's equation; the
  bending you see is drawn within 50 cm of the hole. Click to begin.</p>
</div></div>
""" + BH[i1:]
out19 = HERE / "blackhole.html"
out19.write_text(BH.replace("__THREE__", three).replace("__SCENE__", (HERE / "blackhole.js").read_text(encoding="utf-8")), encoding="utf-8")
print(f"  wrote {out19.name}, {out19.stat().st_size // 1024} KB")

# A stellar black hole (three solar masses) in a suburb
SH = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>A stellar black hole in the neighbourhood</title>").replace("background:#c8d4d8", "background:#1a1612")
i0, i1 = SH.index('<div id="intro">'), SH.index('<button id="vr">')
SH = SH[:i0] + """<div id="intro"><div class="card">
  <h1>A stellar black hole in the neighbourhood</h1>
  <p>A black hole of three times the Sun's mass, about the lightest a dying star is likely to leave, sits in a suburb. Its event horizon is
  8.86 km in radius: half of it rises out of the ground as a black dome 17.7 km across, and the streets ring it, from Horizon Drive at its
  foot, past Photon Sphere Avenue (where light can circle the hole, 13.5 km out) and Last Stable Orbit Boulevard (31.9 km), to 34 km.
  On the boulevard, a major road, meteors ride the last stable orbit above the median, one every 100 yards, at half the speed of light:
  a glowing blur in real time, rocks streaming past when you slow time. Billboards there tell how fast an orbit goes and how many there
  are each second.</p>
  <p>You start by the rail at its foot, 6 m from the horizon by tape, where your clock runs at 0.034% of the time far away (the map
  clock): each of your seconds is 49 minutes out there. Space near the hole is stretched: those 6 m of tape are 1 mm of the Schwarzschild
  radius, and every distance here is a tape-measured one. A billboard at the edge gives the black hole's facts. A white line marks where the horizon meets the ground, and a field 100 m wide
  is lined every 5 m like a football field. Clock signs along the four main roads show the time at 1, 2, 5, 10, 20 and 50 m, then
  every 100 m and every mile, with the pull it takes to stay put there and the tides that would stretch a person; on each, a spinner and a lamp run at that place's own pace, so
  from near the horizon the farther ones race and the nearer ones crawl. Pick up the things lying about and let go: near the horizon they are
  gone before you could see them leave your hand; slow time (or M) and watch them freeze and fade at the edge, never seen to cross. So close, nearly all light from outside falls in: the world is squeezed into a bright dot behind
  you. Ride the car out along its track (up to 130 km/h) and watch the sky open and the clocks speed up, or take the
  helicopter parked in the field to Last Stable Orbit Boulevard and back. People walk the field and the streets, cars
  drive round the rings and airliners fly in and out over East Road, all at their normal pace by their own clocks. One rule is broken on purpose: the ground, the houses, the air and you are held in place. The panel says what would really happen.</p>
  <p>On foot: <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk, shift run &nbsp;&middot;&nbsp; <kbd>E</kbd> get in or out of the car or the helicopter (in either, <kbd>W</kbd> goes) &nbsp;&middot;&nbsp; click a crate, ball or cone to pick it up, click again to let go, <kbd>G</kbd> let go of a ball &nbsp;&middot;&nbsp; <kbd>[</kbd> <kbd>]</kbd> slow or speed up time for everything, <kbd>\\</kbd> real time, <kbd>M</kbd> slow motion &nbsp;&middot;&nbsp; In the car (it runs on a track down East Road): <kbd>W</kbd> ride out to the next stop, <kbd>S</kbd> back in, <kbd>−</kbd> <kbd>=</kbd> speed (30 to 130 km/h) &nbsp;&middot;&nbsp; drag to look<br>
  In VR: left stick walk (hold the left trigger to run) or, in the car, push it up or down to ride out or in and left or right for speed; point at a thing and hold the trigger to pick it up, release to let go; right stick left or right to turn, up or down to speed up or slow time; <b>A</b> get in or out; <b>B</b> let go of a ball; <b>X</b> slow motion.</p>
  <p class="dim">Schwarzschild spacetime: clock rates sqrt(1 - rs/r); distances are proper distances for things held still; the light of the far
  view is followed along its bent path (Binet's equation) for every pixel; near you, within about 500 m, things are drawn in a flat chart
  of tape-measured distances. Click to begin.</p>
</div></div>
""" + SH[i1:]
out20 = HERE / "stellarhole.html"
out20.write_text(SH.replace("__THREE__", three).replace("__SCENE__", (HERE / "stellarhole.js").read_text(encoding="utf-8")), encoding="utf-8")
print(f"  wrote {out20.name}, {out20.stat().st_size // 1024} KB")

# Betelgeuse from 30 AU, from a ship's cupola
BG = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Betelgeuse: a red supergiant, from 30 AU</title>").replace("background:#c8d4d8", "background:#0a0810")
i0, i1 = BG.index('<div id="intro">'), BG.index('<button id="vr">')
BG = BG[:i0] + """<div id="intro"><div class="card">
  <h1>Betelgeuse, from 30 AU</h1>
  <p>Betelgeuse, the red shoulder of Orion, is a red supergiant near the end of its life: about 760 times the Sun's width (in our Solar
  System it would reach past Mars), only 3,600 K at its surface but 126,000 times as bright as the Sun, and it should explode as a
  supernova within about 100,000 years. You are in the glass observation sphere of a ship 30 AU from it, on the side facing the Sun: an 8 m bubble on an arm
  from the ship's long spine, standing on an open grating, so you can look down past your feet at the ship: its tanks, radiators and
  engine. A dark patch on the glass, like a welding helmet's, filters the star: its surface would burn your eyes from any distance.
  Walk through the arm into the crew module and take the lift between its decks: the airlock and suit room with the storm shelter,
  the commons and galley, the bridge, life support and the medical bay; down the spine to the hub, and out by spoke lift to the
  spinning ring, 114 m across at 4 turns a minute, whose spin gives 1 g: the crew's quarters, the farm, the gym, the lounge.</p>
  <p>All its energy comes from a small, dense core, hidden deep inside a vast envelope of thin gas: at the visible surface the gas is
  only a millionth as dense as air (a rough vacuum; labs make far better), yet the envelope is so deep that you cannot see into it, so it still looks like a glowing ball,
  redder than its temperature because titanium oxide in its atmosphere soaks up green and blue light.
  It is no smooth ball: a few enormous convection cells churn its surface, its edge is ragged and fades out into red, a faint
  atmosphere glows round it, and clumps of dust drift farther out. Its probable companion, Siwarha, a young star of about the Sun's
  mass, circles inside its outer atmosphere every 5.8 years. The sky is the real sky from there, recomputed from a star catalogue:
  Rigel is the brightest star, Orion's belt stars blaze, and the Sun is too faint to see.</p>
  <p>Fly the ship (the console in the dome, the list in the panel, or keys 1-9) to Siwarha inside Betelgeuse's outer atmosphere,
  to within 6 AU of the star, to a comet with tails hundreds of millions of km long, and out to the plausible worlds a star like this
  could have: a scorched rocky world; a young super-Jupiter still glowing from its own heat, with three rocky moons; a young rocky
  super-Earth, still cooling, where the light equals Earth's sunlight (around so bright a star, rocky planets form far out); a brown
  dwarf, young enough to shine like a small red sun, with an icy moon; the far comet belt. Trips are flown in real time like a real ship's: a slow turn, a 1 g burn with your destination overhead
  (the thrust gives you weight), a turn at the midpoint, a burn to slow with it beneath your feet. A trip takes days to weeks: speed
  time up with <kbd>]</kbd> (it eases off for the arrival). With the engine off there is no weight outside the spinning ring: you would float, pulling
  yourself along handrails (your view is kept upright).</p>
  <p>Parked at a rocky world or moon, go to the lander bay at the foot of the spine (the lift, the SHIP MAP, or <kbd>L</kbd>), climb
  the lander's ladder (<kbd>E</kbd>), and sit at the controls (<kbd>E</kbd>). The flight down and back is real orbital mechanics in real time,
  about 4 to 6 hours each way (speed it up with <kbd>]</kbd>): undocking, a deorbit burn, half an orbit coasting down, a braking burn (on the
  super-Earth, a fiery entry through its thick air), the hover to touchdown. Each surface is generated without end from its own
  rules (craters, lava, ice ridges), so you can walk or drive the pressurised rover as far as you like, in the world's own gravity;
  on the hot super-Earth you walk in a powered hard suit. Parked at the giant planet or the brown dwarf, drop a probe (<kbd>P</kbd>):
  ride its camera through the cloud decks until the heat destroys it. It takes photographs as it falls (<kbd>C</kbd> for more), shown in
  the gallery on the bridge and in the dome. Labels (<kbd>H</kbd>) name the stars and planets wherever you are.</p>
  <p>Drag to look &nbsp;&middot;&nbsp; <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk (shift runs) &nbsp;&middot;&nbsp; the SHIP MAP screens jump anywhere aboard, the ring too &nbsp;&middot;&nbsp; the console's buttons (or the top-right buttons) slow, speed up or skip a trip; the status screens and bar show where you are &nbsp;&middot;&nbsp; in the lift <kbd>E</kbd> up, <kbd>Q</kbd> down &nbsp;&middot;&nbsp; <kbd>1</kbd>-<kbd>0</kbd> fly somewhere &nbsp;&middot;&nbsp; <kbd>[</kbd> <kbd>]</kbd> slower, faster time, <kbd>\\</kbd> real time &nbsp;&middot;&nbsp; <kbd>F</kbd> filter &nbsp;&middot;&nbsp; <kbd>H</kbd> labels &nbsp;&middot;&nbsp; <kbd>T</kbd> speed up time &nbsp;&middot;&nbsp; away: <kbd>E</kbd> ladder, hatch, seats or rover, space jumps, <kbd>C</kbd> photo<br>
  In VR: left stick walk (left trigger runs), a status screen on your left wrist, right stick turn (up or down in the lift), point at the console and pull the trigger to fly, <b>X</b> filter, <b>B</b> labels, <b>A</b> faster time, <b>Y</b> slower. On a surface, in the lander or in a probe: <b>A</b> act (ladder, hatch, seats, rover, leave the probe), <b>B</b> jump (in a probe, a photo), <b>X</b> labels, right stick up or down: faster or slower time; in the ship, right stick up at the lander's ladder to climb in.</p>
  <p class="dim">Sizes, temperature, brightness and distance are measured (with real uncertainties, given in the panel); the surface pattern, glow and dust
  are typical, not maps; the companion is a 2025 detection, not yet certain; the giant planet, brown dwarf and comet are plausible inventions, the rocky worlds speculative. Stars: AT-HYG v3.2 (Gaia DR3 distances where available). Click to begin.</p>
</div></div>
""" + BG[i1:]
out21 = HERE / "betelgeuse.html"
out21.write_text(BG.replace("__THREE__", three).replace("__SCENE__", (HERE / "betelgeuse_sky.js").read_text(encoding="utf-8") + (HERE / "betelgeuse.js").read_text(encoding="utf-8") + (HERE / "betelgeuse_away.js").read_text(encoding="utf-8")), encoding="utf-8")
print(f"  wrote {out21.name}, {out21.stat().st_size // 1024} KB")

# ---- the fourteenth page: an antimatter starship at 1 g ------------------------------------------------------------------
SS = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Starship: 1 g to the stars</title>").replace("background:#c8d4d8", "background:#05080c")
i0, i1 = SS.index('<div id="intro">'), SS.index('<button id="vr">')
SS = SS[:i0] + """<div id="intro"><div class="card">
  <h1>Starship: 1 g to the stars</h1>
  <p>A large antimatter starship waits in orbit near Earth. Its autopilot can take it to any star on its list: it accelerates at a steady
  <b>1 g</b> (which you feel as ordinary gravity) to the halfway point, turns over, and decelerates at 1 g to arrive at rest, in orbit near
  the most interesting planet. Known planets are real; elsewhere they are generated.</p>
  <p>The trip computer on the bridge works it out exactly, from the metric of special relativity: the ship's own <b>proper time</b> and the
  stars' <b>coordinate time</b> (both starting at today's date and time), the <b>proper velocity</b> w = &gamma;v (which can exceed c) and the
  <b>map velocity</b> v (which never does). Out of the windows the sky is shown as you would see it: at high speed the stars crowd ahead and
  turn blue, and fade and redden behind.</p>
  <p>Proxima Centauri takes 3.5 years by the ship's clock (5.9 on Earth); the centre of the galaxy, 26,670 light years away, takes under 20.
  Within a system the autopilot flies to any planet, the star, or the Moon (press STARS / SYSTEM): Earth to Mars takes about 3 days.</p>
  <p>In the <b>hangar</b>, at the bottom of the lift, a <b>lander</b> can take you down to the surface of the body the ship is orbiting, and back.
  Its autopilot flies by Newton's laws, step by step: a Hohmann transfer to a low orbit, entry on the heat shield where there is air, the engine
  near the ground; it picks a site in the local morning. Then you can step outside.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; click the console buttons &nbsp;&middot;&nbsp; <kbd>[</kbd> <kbd>]</kbd> slower / faster time &nbsp;&middot;&nbsp;
  the lift (in the middle of each deck) has buttons inside, or <kbd>Q</kbd>/<kbd>Z</kbd> up / down when you are in it; the cupola, for looking out, is at the top; the hangar at the bottom<br>
  In VR: left stick walk, right stick turn, trigger to press buttons, <b>A</b> in the lift: next deck, <b>X</b>/<b>Y</b> slower / faster time</p>
  <p class="dim">Star positions, distances and known planets are real; ship design follows published studies of antimatter rockets. Click to begin.</p>
</div></div>
""" + SS[i1:]
SS = SS.replace("__SCENE__", 'const EARTH_JPG = "__EARTH__", MOON_JPG = "__MOON__";\n__SCENE__')
out14 = HERE / "starship.html"
out14.write_text(SS.replace("__THREE__", three).replace("__EARTH__", img("earth.jpg")).replace("__MOON__", img("moon.jpg")).replace("__SCENE__", (HERE / "starship.js").read_text(encoding="utf-8")), encoding="utf-8")

# 218 Etta Avenue, 1910
ET = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>218 Etta Avenue, 1910</title>").replace("background:#c8d4d8", "background:#c8ccc0").replace("#intro.gone{", "#intro{overflow-y:auto;align-items:flex-start;padding:16px 0;box-sizing:border-box} #intro .card{margin:auto} #intro.gone{", 1)
i0, i1 = ET.index('<div id="intro">'), ET.index('<button id="vr">')
ET = ET[:i0] + """<div id="intro"><div class="card">
  <h1>218 Etta Avenue, Sunday 19 June 1910</h1>
  <p>The Fraundorf family's house in the Luxemburg district of St. Louis County, just south of the city line and the River Des Peres:
  Richard Bernhard Fraundorf, 40, a bread baker from Saxony; Louisa, 37; Lulu 12, Joseph 8, Annie 6, Jennie 4 and Richard 2. A frame
  cottage of a storey and a half, L-shaped, its porch in the corner of the L, on a dirt street of cottages, gardens, sheds and chicken
  houses, a few minutes' walk from Broadway and the Barracks streetcar; St. Andrew's frame church up the road; east, the bluff, the
  Iron Mountain railroad and the Mississippi.</p>
  <p>It is late on a Sunday afternoon. Walk up onto the porch and in through the front door, through the parlour, dining room and
  kitchen, up the steep stair to the rooms under the roof; out to the yard, the shed and privy, along Etta Avenue, to Broadway, the
  church and the bluff. Stay into the evening and the lamps are lit.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; shift run &nbsp;&middot;&nbsp; <kbd>E</kbd> read an <b>i</b> point or ask about a person &nbsp;&middot;&nbsp; <kbd>1</kbd>-<kbd>9</kbd> places &nbsp;&middot;&nbsp; <kbd>T</kbd> time speed<br>
  In VR: left stick walk (trigger runs), right stick turn, <b>A</b> read or ask, <b>B</b> next place, <b>X</b> time speed</p>
  <p class="dim">The house's outline, its storeys, materials and neighbours are from the Sanborn fire insurance map of 1908; the family from
  the 1910 census and their photographs; the land from the USGS elevation model. No plan of the inside survives: the rooms and furniture
  are typical of the time, guided by the family's photographs of their parlour. Every <b>i</b> says what is known. Click to begin.</p>
</div></div>
""" + ET[i1:]
out22 = HERE / "etta1910.html"
out22.write_text(ET.replace("__THREE__", three).replace("__SCENE__", (HERE / "etta1910_data.js").read_text(encoding="utf-8") + (HERE / "etta1910.js").read_text(encoding="utf-8")), encoding="utf-8")

# Titan: the shore of Ligeia Mare
TI = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>The shore of Ligeia Mare, Titan</title>").replace("background:#c8d4d8", "background:#3a2414")
i0, i1 = TI.index('<div id="intro">'), TI.index('<button id="vr">')
TI = TI[:i0] + """<div id="intro"><div class="card">
  <h1>The shore of Ligeia Mare, Titan</h1>
  <p>Saturn's largest moon, 73 degrees north, in late 2144. You are the software engineer of a small science base on the southern shore of Ligeia Mare, a sea of liquid methane larger than
  Lake Superior, beside the mouth of Vid Flumina, a river that runs 400 km through canyons half a kilometre deep. The air is four times as
  thick as Earth's and 94 K (-179 C); gravity is a seventh of Earth's; the light, through orange haze, a thousandth of a sunny day.
  Rounded cobbles of water ice lie on the dark shore, as the Huygens probe saw them.</p>
  <p>Walk the shore, climb the hills, jump, bound along, look out over the still, mirror-flat sea. Walk into it and you sink: it is half as
  dense as you.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; <kbd>shift</kbd> bound &nbsp;&middot;&nbsp; <kbd>space</kbd> jump &nbsp;&middot;&nbsp; <kbd>E</kbd> info on what you look at, or get in/out of the rover &nbsp;&middot;&nbsp; <kbd>L</kbd> labels &nbsp;&middot;&nbsp; <kbd>G</kbd> wind and waves &nbsp;&middot;&nbsp; <kbd>H</kbd> readout &nbsp;&middot;&nbsp; <kbd>R</kbd> back to the start<br>
  <kbd>M</kbd> sitting / standing<br>
  In VR: left stick walk (left trigger bounds), right stick turn, <b>B</b> jump, <b>A</b> or right trigger: info, hatches, rover, <b>X</b> labels, <b>Y</b> wind and waves, click the left stick: sitting / standing</p>
  <p class="dim">The sea, its depth and the canyon's size are Cassini's measurements; the shore is the Huygens landing site's; the ground between
  is generated to match Cassini's radar maps, which show nothing smaller than about 300 m. Click to begin.</p>
</div></div>
""" + TI[i1:]
(HERE / "titan.html").write_text(TI.replace("__THREE__", three).replace("__SCENE__", (HERE / "titan.js").read_text(encoding="utf-8")), encoding="utf-8")

# Io: the eastern shore of Loki Patera
IO = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>The shore of Loki Patera, Io</title>").replace("background:#c8d4d8", "background:#000000")
i0, i1 = IO.index('<div id="intro">'), IO.index('<button id="vr">')
IO = IO[:i0] + """<div id="intro"><div class="card">
  <h1>The shore of Loki Patera, Io</h1>
  <p>Jupiter's innermost large moon, the most volcanic world in the solar system: 13 degrees north, on the eastern shore of Loki Patera, a lake
  of lava 202 km across under a glassy black crust. Above it Jupiter hangs still, 19.5 degrees across, 40 times the width of the Moon from
  Earth, waxing and waning; Europa, Ganymede and Callisto cross a black sky full of stars. There is almost no air; gravity is 0.18 g.</p>
  <p>No person could stand here: Jupiter's radiation would give a fatal dose in about three hours. The readout counts it. The lander is a
  robot, and imagined.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; <kbd>shift</kbd> run &nbsp;&middot;&nbsp; <kbd>space</kbd> jump &nbsp;&middot;&nbsp; <kbd>E</kbd> info on what you look at &nbsp;&middot;&nbsp; <kbd>T</kbd> speed up time &nbsp;&middot;&nbsp; <kbd>L</kbd> labels &nbsp;&middot;&nbsp; <kbd>H</kbd> readout &nbsp;&middot;&nbsp; <kbd>M</kbd> sitting / standing &nbsp;&middot;&nbsp; <kbd>J</kbd> jet pack (hold space to fly) &nbsp;&middot;&nbsp; <kbd>R</kbd> back to the start, refuelled<br>
  In VR: left stick walk (left trigger runs), right stick turn, <b>B</b> jump (hold it to fly with the jet pack), click the right stick: jet pack, <b>A</b> or right trigger: info, <b>Y</b> speed up time, <b>X</b> labels, click the left stick: sitting / standing; the readout is on your left wrist</p>
  <p class="dim">Loki's size, crust and overturning are from Voyager, Galileo, Juno and telescopes; Jupiter and its moons are placed from their real
  orbits. The ground is generated in keeping with spacecraft images, which show little smaller than a few hundred metres here. Click to begin.</p>
</div></div>
""" + IO[i1:]
(HERE / "io.html").write_text(IO.replace("__THREE__", three).replace("__SCENE__", (HERE / "io.js").read_text(encoding="utf-8")), encoding="utf-8")

# Eskabo Daan: stick sparring with a computer partner
ES = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Stick sparring: Eskabo Daan and Serrada</title>").replace("background:#c8d4d8", "background:#2a2620")
i0, i1 = ES.index('<div id="intro">'), ES.index('<button id="vr">')
ES = ES[:i0] + """<div id="intro"><div class="card">
  <h1>Stick sparring: Eskabo Daan and Serrada</h1>
  <p>A training hall, an 18-inch rattan stick in your right hand, and in your left a live hand, a training dagger or a second stick.
  Your partner, a computer, wears a helmet with a face grille. It feeds you Serrada's 12 angles of attack, defends against your strikes,
  counters, and spars two-minute rounds. Eskabo Daan (Grandmaster Robert Castro, San Francisco) grew out of Angel Cabales' Serrada
  Eskrima, close-range fighting with a short stick; the angles are Serrada's.</p>
  <p><b>Clear a space at least 2 m across and put on your wrist straps</b>: you will be swinging your arms hard. Safest of all, choose
  <b>Mixed reality</b>: you see your own room through the headset, with the fighters in it (keep them clear of furniture).</p>
  <p>A menu sets everything: the mode (angles 1-12, random angles, your strikes, sparring, combat), your weapons (stick and live hand,
  stick and dagger, two sticks, knife, empty hands), the number of attackers and what they carry, rounds in a row (with a short break between), your toughness, speed, stick hand, seated.
  In VR point your stick at a line and pull the trigger; <b>A</b> or <b>X</b> pauses and brings the menu back. Right stick up/down: the
  stick's angle in your hand; left stick: step; right stick left/right: turn; click the left stick: seated.</p>
  <p>On a computer (for trying it out): click the menu &nbsp;·&nbsp; the mouse moves the stick &nbsp;·&nbsp; <kbd>space</kbd> pause / menu &nbsp;·&nbsp; <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> step &nbsp;·&nbsp; arrows turn</p>
  <p class="dim">Unofficial: not affiliated with or endorsed by Eskabo Daan or the Cabales family. Not a substitute for a teacher or a live partner: the partner's attacks follow the angles but not any school's exact form.
  Click to begin.</p>
</div></div>
""" + ES[i1:]
(HERE / "eskabo.html").write_text(ES.replace("__THREE__", three).replace("__SCENE__", (HERE / "eskabo.js").read_text(encoding="utf-8")), encoding="utf-8")

# The stars at one light-year to the metre
GX = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Starlight Park: the stars at one light-year to the metre</title>").replace("background:#c8d4d8", "background:#05070c")
i0, i1 = GX.index('<div id="intro">'), GX.index('<button id="vr">')
GX = GX[:i0] + """<div id="intro"><div class="card">
  <h1>Starlight Park: the stars at one light-year to the metre</h1>
  <p>A theme park among the stars. The Sun is a glint on a desk. Around it, every star you can see with the naked eye, and every star within 81 light-years, stands in
  its real direction at its real distance: Proxima Centauri 4.2 m away, Sirius 8.6 m, Vega 25 m, Polaris 433 m, Betelgeuse 500 m, the
  centre of the Milky Way 26.7 km straight ahead. Each shines as bright as it would from where you stand: at the desk the sky is our
  night sky; walk away and the constellations come apart. The ground is the plane of the Milky Way; the Oort cloud is a haze 1.6 m round
  the desk.</p>
  <p>There is no ground: platforms float by the stars. Walkways join the nearest stars; a bike on the hub takes trails to stars up to a
  kilometre away (Betelgeuse is a 500 m ride); a car in the car park takes roads to places kilometres off, as far as the Large Magellanic
  Cloud, 163 km, on autopilot: choose where when you get on. Every named star has a platform the car can reach; a helicopter on the
  helipad flies to stars 30 m to 1.5 km away; a jet at the airport flies to runways at the galactic centre, by the black hole, and the Large
  Magellanic Cloud. Every constellation has an attraction sized to it, running through its brightest stars: model railways (the Big Dipper's), roller coasters, sky rides, monorails, maglev trains. Each ends beside a familiar object at real size, so you can judge
  the distance: a lamppost, a school bus, the Betelgeuse house, a lighthouse, a skyscraper, a mountain.</p>
  <p>The stars themselves are far too small to see at this scale: the Sun is 147 nm across, the size of a flu virus. So each platform has
  the instrument it would take: an electron microscope at the desk, light microscopes for the big stars (Betelgeuse is the width of a hair).
  <kbd>E</kbd> beside one to look; in VR, lean into a light microscope's eyepiece. Sitting or standing: the button at the bottom right, or click the left stick in VR.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;·&nbsp; drag to look &nbsp;·&nbsp; <kbd>shift</kbd> faster &nbsp;·&nbsp; <kbd>E</kbd> beside the bike or car to get on and choose where (<kbd>W</kbd><kbd>S</kbd> and <kbd>E</kbd> in the list; <kbd>E</kbd> again on the way for stop or get off), or info on what you look at
  &nbsp;·&nbsp; <kbd>F</kbd> fly (<kbd>space</kbd> / <kbd>C</kbd> up and down, <kbd>=</kbd><kbd>−</kbd> speed) &nbsp;·&nbsp; <kbd>T</kbd> teleport &nbsp;·&nbsp; <kbd>C</kbd> constellation lines &nbsp;·&nbsp; <kbd>P</kbd> hide / show paths &nbsp;·&nbsp; <kbd>O</kbd> hide / show attractions &nbsp;·&nbsp; <kbd>L</kbd> labels &nbsp;·&nbsp; <kbd>H</kbd> readout &nbsp;·&nbsp; <kbd>R</kbd> back to the desk<br>
  In VR: left stick walk (left trigger faster; up/down in the bike or car list), right stick turn, <b>A</b> or right trigger: get on and choose / info, <b>B</b> closes a list, <b>B</b> fly (right stick up/down to climb), <b>X</b> labels, <b>Y</b> constellation lines, click the right stick: hide / show paths, click the left stick: seated; teleport from the panel on your left wrist (point and pull the right trigger)</p>
  <p class="dim">Star positions from the HYG database v4.1 (CC BY-SA 4.0). Distances beyond about 1,000 light-years are uncertain by tens of percent. Click to begin.</p>
</div></div>
""" + GX[i1:]
(HERE / "galaxy.html").write_text(GX.replace("__THREE__", three).replace("__SCENE__", (HERE / "galaxy_data.js").read_text(encoding="utf-8") + (HERE / "galaxy.js").read_text(encoding="utf-8")), encoding="utf-8")

# Galaxies at one million light-years to the metre
UV = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Galaxies at 100,000 light-years to the metre</title>").replace("background:#c8d4d8", "background:#05070c")
i0, i1 = UV.index('<div id="intro">'), UV.index('<button id="vr">')
UV = UV[:i0] + """<div id="intro"><div class="card">
    <h1>Galaxies at 100,000 light-years to the metre</h1>
  <p>The Milky Way is a spiral a metre across over a round glass table; the Sun, a glint 27 cm from its centre; the Magellanic Clouds float
  1.6 and 2 m away. Andromeda is 25 m off, 1.5 m across: the Local Group spreads over about 100 m, joined by walkways. Bike trails go to the
  galaxies hundreds of metres away (the Virgo Cluster, 535 m), roads and a car to the clusters kilometres off (Coma, 3.2 km), a jet to
  runways by the most distant galaxies, 320 km away. The 43,000 galaxies of the 2MASS Redshift Survey trace the cosmic web to 24 km; the
  cosmic microwave background, the edge of what we can see, surrounds everything 457 km away.</p>
<p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;·&nbsp; drag to look &nbsp;·&nbsp; <kbd>E</kbd> about what you look at &nbsp;·&nbsp; <kbd>T</kbd> teleport &nbsp;·&nbsp; <kbd>E</kbd> beside the bike, car, helicopter or jet to ride &nbsp;·&nbsp; <kbd>F</kbd> fly (<kbd>space</kbd> / <kbd>C</kbd> up and down, <kbd>=</kbd><kbd>−</kbd> speed, up to 100 km/s) &nbsp;·&nbsp; <kbd>P</kbd> paths &nbsp;·&nbsp; <kbd>L</kbd> labels &nbsp;·&nbsp; <kbd>H</kbd> readout &nbsp;·&nbsp; <kbd>M</kbd> sitting &nbsp;·&nbsp; <kbd>R</kbd> back to the desk<br>
  In VR: left stick walk or fly, right stick turn, <b>B</b> fly / land (right stick up/down to climb), <b>Y</b> flying speed, <b>A</b> or right trigger: about what you look at, <b>X</b> labels, click the left stick: sitting; teleport from the panel on your left wrist</p>
  <p class="dim">Galaxy positions: the 2MASS Redshift Survey (Huchra et al. 2012), distances from redshift; named galaxies from NED and the literature. Far distances are where galaxies are now (comoving). Click to begin.</p>
</div></div>
""" + UV[i1:]
(HERE / "universe.html").write_text(UV.replace("__THREE__", three).replace("__SCENE__", (HERE / "universe_data.js").read_text(encoding="utf-8") + (HERE / "universe.js").read_text(encoding="utf-8")), encoding="utf-8")

# Mars: a tourist at a hotel on the rim of Valles Marineris, some centuries from now
MA = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>The Coprates Rim Hotel, Valles Marineris, Mars</title>").replace("background:#c8d4d8", "background:#2a1a10")
i0, i1 = MA.index('<div id="intro">'), MA.index('<button id="vr">')
MA = MA[:i0] + """<div id="intro"><div class="card">
  <h1>The Coprates Rim Hotel, Valles Marineris, Mars</h1>
  <p>Some centuries from now, a tourist on Mars. You stand in a hotel's glass observation lounge on the north rim of Coprates Chasma
  (11.75° S, 62.70° W), where Valles Marineris, the canyon as long as the United States is wide, is 10 km deep. A glass-floored deck runs out over
  the drop. Gravity is 0.38 g; outside, the air is 0.6% of Earth's, so through the airlock you wear a suit. The sky is butterscotch, blue round the
  setting Sun; Phobos crosses it west to east twice a sol.</p>
  <p>The ground is real: Mars as NASA's laser altimeter measured it, 463 m between points here and 1.85 km across the rest of Valles Marineris;
  smaller detail is generated. The colony is imagined, built the way physics says it would have to be: people live under rock and regolith.</p>
  <p>The hotel works the way a real one would have to: everything a guest uses is joined by pressurised corridors buried under regolith, so you go
  about in ordinary clothes. Follow the green arrows from the lounge to the hub (lobby, café, a small park), and from there to the <b>Canyon Lift</b>
  (down the wall to the canyon floor, 10 km below), the <b>maglev</b> (570 km to the Melas Overlook), the <b>rover garage</b>, the <b>greenhouse</b>, the
  <b>tram</b> to the rocket port, and the <b>suit room</b>. To walk outside, use a suitport. Walk up to anything and press <kbd>E</kbd> (A in VR). Rides are sped up.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; <kbd>shift</kbd> run &nbsp;&middot;&nbsp; <kbd>space</kbd> jump &nbsp;&middot;&nbsp; <kbd>E</kbd> ride, drive, get out, or info on what you look at &nbsp;&middot;&nbsp; in the rover <kbd>W</kbd><kbd>S</kbd> drive, <kbd>A</kbd><kbd>D</kbd> steer &nbsp;&middot;&nbsp; <kbd>T</kbd> speed up time &nbsp;&middot;&nbsp; <kbd>L</kbd> labels &nbsp;&middot;&nbsp; <kbd>H</kbd> readout &nbsp;&middot;&nbsp; <kbd>M</kbd> sitting / standing &nbsp;&middot;&nbsp; <kbd>R</kbd> back to the lounge<br>
  In VR: left stick walk or drive (left trigger runs), right stick turn, <b>B</b> jump, <b>A</b> or right trigger: ride, drive, get out, or info, <b>Y</b> speed up time, <b>X</b> labels, click the left stick: sitting / standing; the readout is on your left wrist</p>
  <p class="dim">Elevations: Mars Orbiter Laser Altimeter (MOLA), Mars Global Surveyor, NASA PDS. Loading the ground…</p>
</div></div>
""" + MA[i1:]
(HERE / "mars.html").write_text(MA.replace("__THREE__", three).replace("__SCENE__", (HERE / "mars_data.js").read_text(encoding="utf-8") + (HERE / "mars.js").read_text(encoding="utf-8")), encoding="utf-8")

# Glen Carbon, 3026: one best guess at a thousand years of today's trends
GC3 = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Route 157, Glen Carbon, Illinois, in 3026</title>").replace("background:#c8d4d8", "background:#1a2218")
i0, i1 = GC3.index('<div id="intro">'), GC3.index('<button id="vr">')
GC3 = GC3[:i0] + """<div id="intro"><div class="card">
  <h1>Route 157, Glen Carbon, Illinois, in 3026</h1>
  <p>You stand on Route 157 at Chain of Rocks Road, at the foot of the bluff above the Mississippi's floodplain, on a hot July afternoon a thousand years from now.
  This is one best guess, not a prediction: what today's trends (population, climate, how long buildings and roads last, energy, farming) would most likely make of this
  place. Signs explain each guess: its reasons, and how unsure anyone could be. Look at one and press <kbd>E</kbd>.</p>
  <p>The ground is real (USGS elevations). Today's roads, from OpenStreetMap, are drawn as faint lines where they used to run; <kbd>G</kbd> hides them. Most of today's
  subdivisions are old forest, with the foundations of the houses under the leaves; Route 157 is a narrow, shaded road for small automated pods; the university town and
  Glen Carbon's old village centre are towns of thick-walled, shaded buildings; the interstate's embankment carries an electric railway. Pod stops at the crossroads go to the
  university town and to Glen Carbon village.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; <kbd>shift</kbd> run &nbsp;&middot;&nbsp; <kbd>space</kbd> jump &nbsp;&middot;&nbsp; <kbd>E</kbd> read a sign / ride a pod &nbsp;&middot;&nbsp; <kbd>G</kbd> today's roads &nbsp;&middot;&nbsp; <kbd>T</kbd> speed up time &nbsp;&middot;&nbsp; <kbd>L</kbd> labels &nbsp;&middot;&nbsp; <kbd>H</kbd> readout &nbsp;&middot;&nbsp; <kbd>M</kbd> sitting / standing &nbsp;&middot;&nbsp; <kbd>R</kbd> back to the start<br>
  In VR: left stick walk (left trigger runs), right stick turn, <b>A</b> or right trigger: read / ride, <b>B</b> jump, click the right stick: today's roads, <b>Y</b> time, <b>X</b> labels, click the left stick: sitting / standing; the readout is on your left wrist</p>
  <p class="dim">Elevations: USGS 3DEP via the AWS Terrain Tiles. Today's map: © OpenStreetMap contributors (ODbL). Loading the ground…</p>
</div></div>
""" + GC3[i1:]
(HERE / "glencarbon.html").write_text(GC3.replace("__THREE__", three).replace("__SCENE__", (HERE / "glencarbon_data.js").read_text(encoding="utf-8") + (HERE / "glencarbon.js").read_text(encoding="utf-8")), encoding="utf-8")

# Glen Carbon and Edwardsville, September 1941: drive a 1940 Ford V8 round the county seat and the coal village, on the maps of the time
G41 = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Glen Carbon and Edwardsville, Illinois, September 1941: a drive</title>").replace("background:#c8d4d8", "background:#2a2418").replace("#intro.gone{", "#intro{overflow-y:auto;align-items:flex-start;padding:16px 0;box-sizing:border-box} #intro .card{margin:auto} #intro.gone{", 1)
i0, i1 = G41.index('<div id="intro">'), G41.index('<button id="vr">')
_g41c = _json.loads((HERE / "glen1941_data" / "sounds" / "credits.json").read_text(encoding="utf-8")) if (HERE / "glen1941_data" / "sounds" / "credits.json").exists() else []
_g41s = {}
for c in _g41c: _g41s.setdefault(c["kind"], []).append(data_url(HERE / "glen1941_data" / "sounds" / (c["clip"] + ".m4a"), "audio/mp4"))
_g41seen, _g41rows = set(), []
for c in _g41c:
    if (c["title"], c["author"]) in _g41seen: continue
    _g41seen.add((c["title"], c["author"])); _g41rows.append('<li>%s: %s, %s (<a href="%s" target="_blank" rel="noopener">source</a>)</li>' % (_html.escape(c["title"]), _html.escape(c["author"]), _html.escape(c["licence"]), _html.escape(c["url"])))
G41 = G41[:i0] + """<div id="intro"><div class="card">
  <h1>Glen Carbon and Edwardsville, September 1941</h1>
  <p>Wednesday 10 September 1941, mid-afternoon: the month Madison County's first full set of air photographs was taken. You stand at the roadside
  on Route 157 at Peters, at the foot of the bluff, beside your 1940 Ford V8. Walk about, or get in and drive: up the bluff road (157 and US Bypass 40) past the
  farmland where Glenwood Drive is today, to US 66 and north into Edwardsville; or east at Peters along Bypass 40 (today's Route 162) past Glen Carbon, the coal village.
  If you'd rather look than steer, press <kbd>J</kbd> in the car and pick a place: the car drives you there by the roads of 1941, gently.</p>
  <p>The roads, railways, buildings, woods and ponds are where the US Geological Survey's maps of 1937 and 1945 put them; the ground is real (USGS elevations), and
  the roads are graded as the highway engineers of the time graded them, in long even slopes. The shapes of most buildings, the crops in each field, the traffic and
  the signs are typical of the place and time, not documented one by one. Near a marked place a card says what is <b>known</b>, what is <b>inferred</b> and what is <b>typical</b>.</p>
  <p><b>On foot:</b> <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; <kbd>shift</kbd> run &nbsp;&middot;&nbsp; <kbd>E</kbd> get in the car &nbsp;&middot;&nbsp; <kbd>F</kbd> fast walking (not real).
  <b>In the car:</b> <kbd>J</kbd> pick a place and be driven there &nbsp;&middot;&nbsp; or drive: <kbd>W</kbd> accelerate, <kbd>S</kbd> brake (hold at a stop to reverse), <kbd>A</kbd><kbd>D</kbd> steer, <kbd>space</kbd> handbrake &nbsp;&middot;&nbsp; <kbd>E</kbd> get out &nbsp;&middot;&nbsp; <kbd>B</kbd> horn &nbsp;&middot;&nbsp; <kbd>C</kbd> view from behind &nbsp;&middot;&nbsp; <kbd>F</kbd> fast mode (not 1941 driving) &nbsp;&middot;&nbsp; <kbd>G</kbd> shift gears yourself (<kbd>Z</kbd> up, <kbd>Q</kbd> down) &nbsp;&middot;&nbsp; <kbd>R</kbd> back onto the road.
  <b>Always:</b> <kbd>M</kbd> map &nbsp;&middot;&nbsp; <kbd>J</kbd> places &nbsp;&middot;&nbsp; <kbd>]</kbd> <kbd>[</kbd> jump to the next / previous place &nbsp;&middot;&nbsp; <kbd>T</kbd> speed up time &nbsp;&middot;&nbsp; <kbd>L</kbd> labels &nbsp;&middot;&nbsp; <kbd>H</kbd> readout. A gamepad works too.<br>
  In VR, on foot: left stick walk (left trigger runs), right stick turn, <b>A</b> get in the car, <b>B</b> jump to the next place, <b>X</b> fast walking, <b>Y</b> speed up time.
  In the car (seated): <b>B</b> choose a place, <b>X</b> be driven there (or stop), or drive: right trigger accelerate, left trigger brake, left stick steer, right grip handbrake; <b>A</b> get out, left grip fast mode, click the right stick to re-centre your seat.</p>
  <p class="dim">Maps: USGS topographic maps (public domain). Roads and footprints: &copy; OpenStreetMap contributors (ODbL), kept only where the old maps show them. The 1941 air photographs (Illinois State Geological Survey scans) were used only to check.
  Car: "1940_ford_v8" by Saurav Maity, <a href="https://sketchfab.com/3d-models/1940-ford-v8-d9e2efb283534eebae96cf0963820d35" target="_blank" rel="noopener">Sketchfab</a>, CC BY 4.0. <a href="credits/glen1941.html" target="_blank" rel="noopener">Credits</a></p>
  <details class="dim" onclick="event.stopPropagation()"><summary>Sound recordings: credits and licences</summary><p>Real recordings: the engine is a 1951 Mercury flathead V8 (the 1940 Ford's engine family); the horn, doors, gearshift, gravel, trains and night insects are 1930s-40s studio recordings from the USC sound-effects library; birds and cicadas are today's of the region.</p><ul style="font-size:12px;line-height:1.45">""" + "".join(_g41rows) + """</ul></details>
  <p class="dim">Loading the land…</p>
</div></div>
""" + G41[i1:]
_g41car = HERE / "glen1941_data" / "car" / "ford1940_v8_sauravmaity.glb"
_g41pre = gltf_addons() + ("const G41_CAR = \"" + data_url(_g41car, "model/gltf-binary") + "\";\n" if _g41car.exists() else "") + ("const G41_SOUNDS = " + _json.dumps(_g41s) + ";\n" if _g41s else "")
(HERE / "glen1941.html").write_text(G41.replace("__THREE__", three).replace("__SCENE__", _g41pre + (HERE / "glen1941_data.js").read_text(encoding="utf-8") + (HERE / "glen1941.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote glen1941.html", (HERE / "glen1941.html").stat().st_size // 1024, "KB")

# Boston, the Lord's Day, 17 January 1706: the day Benjamin Franklin was born
BO = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Boston, 17 January 1706: the day Benjamin Franklin was born</title>").replace("background:#c8d4d8", "background:#2a2a30").replace("#intro.gone{", "#intro{overflow-y:auto;align-items:flex-start;padding:16px 0;box-sizing:border-box} #intro .card{margin:auto} #intro.gone{", 1)
i0, i1 = BO.index('<div id="intro">'), BO.index('<button id="vr">')
BO = BO[:i0] + """<div id="intro"><div class="card">
  <h1>Boston, 17 January 1706</h1>
  <p>Sunday morning, the Lord's Day, 6 January 1705/6 by the calendar then in use: the day Benjamin Franklin is born in his father's rented house on the street
  below the South meetinghouse, and carried across the street to be baptized. Snow began on Saturday at noon "and there fell a pritty deal that night"
  (<i>Boston News-Letter</i>, 7 January). It is just after nine and the bell is ringing: the town is walking to meeting, each household from its own door to its
  own meetinghouse. By law no one may work, travel, or walk the streets without need, so between the meetings the streets are all but empty.
  At about half past one Josiah Franklin carries his newborn son across the street to be baptized (the hour is not recorded).</p>
  <p>The town of some 7,500 people stands on the Shawmut peninsula as it was: the three summits of the Trimountain (Centry Hill 138 feet high), Fort Hill and
  Copp's Hill, the Great Cove with its wharves and the decaying Barricado, the Mill Pond and Mill Creek, the Neck to Roxbury. The streets are those the
  selectmen named in 1708; the houses stand where John Bonner's plan of 1722 draws them. Near each marked place a card says what is <b>known</b>, what is
  <b>inferred</b> and what is <b>typical</b>.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; <kbd>shift</kbd> walk faster &nbsp;&middot;&nbsp; <kbd>J</kbd> list of places and times of day (click to go) &nbsp;&middot;&nbsp; <kbd>N</kbd> next time of day &nbsp;&middot;&nbsp; <kbd>]</kbd> <kbd>[</kbd> next / previous place &nbsp;&middot;&nbsp; <kbd>O</kbd> choose what is shown &nbsp;&middot;&nbsp; <kbd>H</kbd> hide everything &nbsp;&middot;&nbsp; <kbd>L</kbd> labels &nbsp;&middot;&nbsp; <kbd>M</kbd> map &nbsp;&middot;&nbsp; <kbd>T</kbd> speed up time &nbsp;&middot;&nbsp; <kbd>F</kbd> fast walking (not real)<br>
  In VR: left stick walk (left trigger: faster), right stick turn, <b>B</b> next place, <b>X</b> fast walking, <b>Y</b> speed up time, click the left stick: hide everything. On your left wrist, a menu of what is shown (and the next time of day): point at it with your right hand and pull the trigger.</p>
  <p class="dim">The people near you are MakeHuman bodies (CC0) dressed after the Boston evidence of 1704&ndash;07: runaway advertisements in the <i>News-Letter</i>,
  portraits, Sewall's diary on wigs (notes in boston1706_data/people/DRESS_1706.md). They move with motion capture of modern people (Carnegie Mellon University);
  further off they are simple figures in the same colours. The households and their houses are typical, not known; Josiah Franklin is the one named person.</p>
  <p class="dim">Maps: John Bonner, <i>The Town of Boston in New England</i> (1722), New York Public Library scan, public domain; historic shorelines: Leventhal Map &amp; Education Center (public domain); elevations: USGS 3DEP; streets: &copy; OpenStreetMap contributors (ODbL), kept where the streets of 1708 ran. <a href="credits/boston1706.html" target="_blank" rel="noopener">Credits</a></p>
  <p class="dim">Loading the town…</p>
</div></div>
""" + BO[i1:]
# the people (boston_people.js): MakeHuman bodies dressed for 1706 (boston1706_data/people/src), moving with London's motion-capture clips
_bomodels = {p.stem: data_url(p, "model/gltf-binary") for p in sorted((HERE / "boston1706_data" / "people").glob("*.glb"))}
_bomodels["clips"] = data_url(HERE / "london_data" / "people" / "clips.glb", "model/gltf-binary")
_bosnd = {p.stem: data_url(p, "audio/mp4") for p in sorted((HERE / "boston1706_data" / "sounds").glob("*.m4a"))}
_bojs = gltf_addons() + addon("meshopt_decoder.js", ["MeshoptDecoder"]) + "const BP_MODELS = " + _json.dumps(_bomodels) + ";\nconst B_SOUNDS = " + _json.dumps(_bosnd) + ";\n"
(HERE / "boston1706.html").write_text(BO.replace("__THREE__", three).replace("__SCENE__", _bojs + (HERE / "boston1706_data.js").read_text(encoding="utf-8") + (HERE / "boston1706.js").read_text(encoding="utf-8") + (HERE / "boston_people.js").read_text(encoding="utf-8") + (HERE / "boston_sound.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote boston1706.html", (HERE / "boston1706.html").stat().st_size // 1024, "KB")

# Edwardsville, 1962: the town as it stood, and the Madison County jail inside and out
ED = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Edwardsville, Illinois, 1962: the town and the Madison County jail</title>").replace("background:#c8d4d8", "background:#1c1c22")
i0, i1 = ED.index('<div id="intro">'), ED.index('<button id="vr">')
ED = ED[:i0] + """<div id="intro"><div class="card">
  <h1>Edwardsville, 1962</h1>
  <p>Saturday afternoon, 21 July 1962, in the seat of Madison County, Illinois. You start on North Main Street in front of the county jail:
  the sheriff's house of 1869, Second Empire with a mansard roof, and behind it the jail, the iron cage of 1869 and the steel cells of 1904.
  Walk in through the front door and through the back of the hall into the jail; or go anywhere in town, downtown, the courthouse, the Wildey,
  Leclaire and the fields beyond.</p>
  <p>Built from the records: the USGS elevations; the USGS map of 1954 (aerial photographs of 1952), which decides which of today's buildings
  and streets stood then, and puts back houses that are gone; the Sanborn fire insurance maps of 1930-47 for downtown and the jail's outline;
  and E. W. Bowles's history of the jail (1960) for its cells and fittings. No plans of the jail survive, so its rooms are reconstructed as such
  jails were built. The blue <b>i</b> points say what is known and what is guessed.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; <kbd>shift</kbd> run &nbsp;&middot;&nbsp; <kbd>M</kbd> list of places &nbsp;&middot;&nbsp; <kbd>1</kbd>-<kbd>0</kbd> jump to a place, <kbd>N</kbd> / <kbd>P</kbd> next / previous &nbsp;&middot;&nbsp; <kbd>E</kbd> read the nearest <b>i</b> or ask about a person &nbsp;&middot;&nbsp; <kbd>T</kbd> speed up time<br>
  In VR: left stick walk (left trigger runs), right stick turn, <b>A</b> read, <b>B</b> next place, <b>Y</b> previous place, <b>X</b> speed up time</p>
  <p class="dim">Elevations: USGS 3DEP via the AWS Terrain Tiles. Maps: USGS Edwardsville quadrangle 1954 and 1968; Sanborn Map Company, Edwardsville 1930 (Library of Congress); © OpenStreetMap contributors (ODbL). Loading…</p>
</div></div>
""" + ED[i1:]
(HERE / "edwardsville.html").write_text(ED.replace("__THREE__", three).replace("__SCENE__", (HERE / "edwardsville_data.js").read_text(encoding="utf-8") + (HERE / "edwardsville.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote edwardsville.html")

# The Endless Land: one procedurally generated world on land, every region a different kind of place; walk, glide, or take the endless railway
EL = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>The Endless Land</title>").replace("background:#c8d4d8", "background:#18202a")
i0, i1 = EL.index('<div id="intro">'), EL.index('<button id="vr">')
EL = EL[:i0] + """<div id="intro"><div class="card">
  <h1>The Endless Land</h1>
  <p>A world on land that goes on in every direction and is made as you go. Every region, a kilometre or two across, is a different kind of
  place, with its own name, ground, sky and things standing in it: mushroom meadows, crystal dunes, islands floating over a lake, forests of
  stone pillars, glass woods, a drowned city, coral highlands, ember fields, frost peaks, plains of giant bones, toy geometry, a great lake,
  arch canyons, a clockwork grove, grass taller than trees. The same place is always the same (add <kbd>?seed=2</kbd> to the address for
  another world).</p>
  <p>Get about on foot, by <b>glider</b> (fly anywhere), or on the <b>endless railway</b>: two tracks running east and west for ever, a station
  every 3 km, trains waiting 20 seconds at each. You can land on the floating islands, the pillar tops and the lily pads.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; <kbd>shift</kbd> run &nbsp;&middot;&nbsp; <kbd>space</kbd> jump (up, in the glider) &nbsp;&middot;&nbsp; <kbd>C</kbd> down &nbsp;&middot;&nbsp; <kbd>G</kbd> glider on / off &nbsp;&middot;&nbsp; <kbd>E</kbd> board or leave a train &nbsp;&middot;&nbsp; <kbd>T</kbd> speed up time &nbsp;&middot;&nbsp; <kbd>R</kbd> back to the first station<br>
  In VR: left stick walk or fly (left trigger fast), right stick turn, and up / down in the glider; <b>A</b> or right trigger board / leave a train; <b>B</b> glider on / off; <b>X</b> time; <b>Y</b> back to the first station</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + EL[i1:]
(HERE / "endless.html").write_text(EL.replace("__THREE__", three).replace("__SCENE__", (HERE / "endless.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote endless.html")

# A backyard at ×10,000: a procedurally laid-out yard; a micrometre is a centimetre
BY = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>A backyard at ×10,000</title>").replace("background:#c8d4d8", "background:#1a2414")
i0, i1 = BY.index('<div id="intro">'), BY.index('<button id="vr">')
BY = BY[:i0] + """<div id="intro"><div class="card">
  <h1>A backyard, at ×10,000</h1>
  <p>You are 10,000 times smaller: 170 µm tall. A micrometre is a centimetre here, a millimetre is 10 m, a metre is 10 km, so the yard is
  200 by 300 km. Viruses are specks of a millimetre or two, bacteria pebbles of 1-2 cm, skin cells 30-40 cm plates, a mite a 5 m beetle,
  an ant 50 m long, a grass blade a green wall 30 m wide and 700 m tall, a dew drop a 10 m globe of water, a fallen leaf a kilometre-wide plain.</p>
  <p>The yard is laid out from a seed (add <kbd>?seed=2</kbd> for another): a lawn, a flower bed with dandelions, a maple and its leaf litter, a
  concrete patio (a 1 km cliff), a puddle from last night's rain. What is near you is generated as you go, at real sizes; the animals move at
  their real speeds, so an ant runs at 300 m/s here (<kbd>T</kbd> slows time).</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; <kbd>shift</kbd> run &nbsp;&middot;&nbsp; <kbd>space</kbd> jump (up, when flying) &nbsp;&middot;&nbsp; <kbd>C</kbd> down &nbsp;&middot;&nbsp; <kbd>G</kbd> fly on / off &nbsp;&middot;&nbsp; <kbd>E</kbd> what is that? &nbsp;&middot;&nbsp; <kbd>L</kbd> labels on / off &nbsp;&middot;&nbsp; <kbd>M</kbd> places in the yard (<kbd>1</kbd>-<kbd>0</kbd>, <kbd>N</kbd>) &nbsp;&middot;&nbsp; <kbd>T</kbd> slow time<br>
  In VR: left stick walk or fly (left trigger fast), right stick turn, and up / down when flying; <b>A</b> or right trigger: what is that?; <b>B</b> fly on / off; <b>X</b> slow time; <b>Y</b> next place; click the left stick: labels on / off</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + BY[i1:]
(HERE / "backyard.html").write_text(BY.replace("__THREE__", three).replace("__SCENE__", (HERE / "backyard.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote backyard.html")

# A bathroom sink at ×10,000, starting in your own room as a house on the counter (mixed reality)
SK = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>A bathroom sink at ×10,000</title>").replace("background:#c8d4d8", "background:#d8d4cc")
i0, i1 = SK.index('<div id="intro">'), SK.index('<button id="vr">')
SK = SK[:i0] + """<div id="intro"><div class="card">
  <h1>A bathroom sink, at ×10,000</h1>
  <p>You are 10,000 times smaller: 170 µm tall. A micrometre is a centimetre here, a millimetre is 10 m, a centimetre 100 m, so the basin is
  a white bowl 4.9 km across and 1.65 km deep, the faucet a chrome tower 1 km high, the drain a shaft 330 m wide falling 1.2 km to the water
  in the trap. Bacteria are pebbles of 1-2 cm, viruses specks of a millimetre or two, a hair a cable 70 cm thick.</p>
  <p>On a Quest, <b>Enter mixed reality</b>: your own room becomes a house 0.5 mm across on the counter, its windows looking out on the sink.
  Your room is one module of a science station 3 mm across on the counter: map and instruments on your walls, never over your own furniture. Walk into the airlock; its door closes behind you, the outer door opens, and you step out. <b>Enter VR</b> starts you outside the house.</p>
  <p>Three vehicles are parked by the porch: an electric trail bike for the flats, a wall-climbing crawler with gecko-style adhesive tracks (down the basin's walls and the drain), and a flapping-wing micro-drone like Harvard's RoboBee. Or clip on the winch rope.</p>
  <p>The counter and basin are <b>Sink National Park</b>: a visitor center, trails with signs, overlooks on the Counter Canyon (the counter's edge, 8.5 km deep, nearly five times the Grand Canyon) and the Great Basin, a campground, and other visitors your size hiking, climbing, paragliding and skiing the glaze. Twelve rarer things are scattered far apart (a water bear, a rotifer, a diatom, glitter, an eyelash...): your field guide keeps the ones you find.</p>
  <p>A lift at the counter's front edge goes 8.5 km down the cabinet to the bathroom floor: tiles 3 km across, grout trenches 30 m wide, sand-grain boulders, and under the cabinet dust bunnies, dust mites and a silverfish 110 m long. Step on the lift's deck and press <kbd>E</kbd> (or <b>A</b>).</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; <kbd>shift</kbd> run &nbsp;&middot;&nbsp; <kbd>B</kbd> get on / off the nearest vehicle &nbsp;&middot;&nbsp; <kbd>R</kbd> clip the winch rope on / off &nbsp;&middot;&nbsp; <kbd>E</kbd> what is that? &nbsp;&middot;&nbsp; <kbd>L</kbd> labels &nbsp;&middot;&nbsp; <kbd>M</kbd> places &nbsp;&middot;&nbsp; <kbd>T</kbd> slow time<br>
  In VR: left stick move (left trigger: throttle / fast), right stick turn (and up / down on the drone); <b>A</b> or right trigger: what is that?, or ride the lift; <b>B</b> get on / off the nearest vehicle; <b>X</b> rope; <b>Y</b> next place (press twice: once to see where, again to go); click the right stick: slow time. The same and more are on the left-wrist menu: point with your right hand and pull the trigger</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + SK[i1:]
(HERE / "sink.html").write_text(SK.replace("__THREE__", three).replace("__SCENE__", (HERE / "sink.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote sink.html")

# A strep throat at ×10,000, starting in your own room as a module of a research capsule on the tonsil (mixed reality)
TH = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>A strep throat at ×10,000</title>").replace("background:#c8d4d8", "background:#1a0c0c")
i0, i1 = TH.index('<div id="intro">'), TH.index('<button id="vr">')
TH = TH[:i0] + """<div id="intro"><div class="card">
  <h1>A strep throat, at ×10,000</h1>
  <p>You are 10,000 times smaller: 170 µm tall. A micrometre is a centimetre here, a millimetre 10 m, a centimetre 100 m. The throat is a red cave
  280 m wide; the mouth a cavern 700 m long with teeth 100 m tall; the windpipe a tube 200 m across and 1.1 km long; an air sac in the lung a room
  2 m across. The bacteria of strep throat, <i>Streptococcus pyogenes</i>, are chains of beads 1 cm each, and white blood cells 12 cm across hunt them.</p>
  <p>On a Quest, <b>Enter mixed reality</b>: your own room becomes a module of Tonsil Station, a sealed research capsule 1.4 mm long on a deck above the infected tonsil; your windows look out into the throat. Walk into the airlock; it closes behind you and opens on the deck. From there, with your thruster pack, everything is open: up into the mouth and nose, down past the vocal folds to the windpipe and an air sac of the lung, or down the esophagus to the stomach. Walk back into the station's airlock to go home. <b>Enter VR</b> starts you on the deck, with a lab behind the airlock.</p>
  <p>Inside a body it is dark: you have a helmet lamp, the station has floodlights, and daylight glows in through the open mouth and nostrils (<kbd>F</kbd> for an even light instead). Ten rarer things are hidden about (a tonsil stone, a sesame seed, a dust cell in the lung...): your field guide keeps the ones you find.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; <kbd>shift</kbd> fast &nbsp;&middot;&nbsp; <kbd>space</kbd> / <kbd>C</kbd> up / down &nbsp;&middot;&nbsp; <kbd>G</kbd> walk / fly &nbsp;&middot;&nbsp; <kbd>E</kbd> what is that? &nbsp;&middot;&nbsp; <kbd>L</kbd> labels &nbsp;&middot;&nbsp; <kbd>M</kbd> places &nbsp;&middot;&nbsp; <kbd>F</kbd> lights<br>
  In VR: left stick move (left trigger fast), right stick turn and up / down; <b>A</b> or right trigger: what is that?; <b>X</b> walk / fly; <b>Y</b> next place (press twice); <b>B</b> lights; the left-wrist menu has places and more</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + TH[i1:]
(HERE / "throat.html").write_text(TH.replace("__THREE__", three).replace("__SCENE__", (HERE / "throat.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote throat.html")

# A human head at ×10,000: from the scalp, through the hair, down a lift through the skull into the fluid over the brain (mixed reality)
BRN = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Into the brain at ×10,000</title>").replace("background:#c8d4d8", "background:#0e1218")
i0, i1 = BRN.index('<div id="intro">'), BRN.index('<button id="vr">')
BRN = BRN[:i0] + """<div id="intro"><div class="card">
  <h1>Into the brain, at ×10,000</h1>
  <p>You are 10,000 times smaller: 170 µm tall. A micrometre is a centimetre here, a millimetre 10 m, a centimetre 100 m. You stand on the top of someone's head:
  the hairs are trunks 70 cm thick and hundreds of metres long, the skin a plain of flat dead cells 35 cm across. Under you, 65 m of scalp, 60 m of skull,
  the brain's coverings and a layer of fluid; then the brain, 1.7 km long, its folds 100 m wide and its grooves 150 m deep.</p>
  <p>On a Quest, <b>Enter mixed reality</b>: your own room becomes a module of Crown Station, a research capsule on a shaved patch of scalp. It is fitted out as a real neuroscience lab (a patch-clamp rig, a two-photon microscope, a biosafety cabinet, freezers, a cryostat, a working bench), placed round your walls clear of your furniture; a door on the far wall leads further into the building, and your windows on that side look into its corridor and other labs. Walk into the airlock; it opens on the deck. A glass walkway leads through the hair to the portal, where a lift goes down through the layers of the scalp and the skull into the fluid over the brain. From there a glass gallery runs through that fluid, over the brain's folds and grooves, past its arteries and veins: it never touches the brain itself (the giant is not hurt; the shaft is as thin as an acupuncture needle). The gallery runs 1.2 km, from over the forehead to toward the back of the head; through its glass floor you see hundreds of glowing neurons and their long connections into the white matter, with spikes (action potentials) running along them, slowed down. Click anything (or point and pull the trigger in VR) for a panel explaining it. Walk back into the station's airlock to go home. <b>Enter VR</b> starts you on the deck, with a lab behind the airlock.</p>
  <p>Through the gallery's glass floor you look down into the cortex: brain tissue is solid with cells and opaque, so, as in a modern microscope picture, it is shown cleared, with a few neurons glowing in their own colours and every nucleus a faint blue speck. Ten rarer things are hidden about (a head louse, a Demodex mite, a Betz cell seen through the brain's surface...): your field guide keeps the ones you find.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; <kbd>shift</kbd> fast &nbsp;&middot;&nbsp; <kbd>space</kbd> / <kbd>C</kbd> up / down &nbsp;&middot;&nbsp; <kbd>G</kbd> walk / fly &nbsp;&middot;&nbsp; <kbd>E</kbd> what is that? &nbsp;&middot;&nbsp; <kbd>L</kbd> labels &nbsp;&middot;&nbsp; <kbd>M</kbd> places &nbsp;&middot;&nbsp; <kbd>F</kbd> lights<br>
  Lifts are small hoists: on the platform, hold <kbd>space</kbd> / <kbd>C</kbd> (right stick up / down in VR) to ride, or press the yellow box's buttons (click, or point and pull the trigger; <kbd>R</kbd> top, <kbd>V</kbd> bottom); wait at a landing and it comes to you. Steep parts of the gallery have stairs. The head is all there: walk anywhere on its crown, and fly (<kbd>G</kbd>, or <b>X</b> in VR) where it gets too steep, down to the hairline and over the sides. For comfort in VR you can teleport: while walking, push the right stick forward to aim an arc, and let go to jump there. <kbd>K</kbd> turns on a comfort vignette that narrows your view while a lift moves you. In VR: left stick move (left trigger fast), right stick turn and up / down; <b>A</b> or right trigger: what is that?; <b>X</b> walk / fly; <b>Y</b> next place (press twice); <b>B</b> lights; the left-wrist menu has places and more</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + BRN[i1:]
(HERE / "brain.html").write_text(BRN.replace("__THREE__", three).replace("__SCENE__", (HERE / "brain.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote brain.html")

# The ear at ×10,000: a research station at the ear canal's mouth; the canal, the eardrum, the middle ear (up the Eustachian tube) and the cleared inner ear (mixed reality)
EAR = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Into the ear at ×10,000</title>").replace("background:#c8d4d8", "background:#0e1218")
i0, i1 = EAR.index('<div id="intro">'), EAR.index('<button id="vr">')
EAR = EAR[:i0] + """<div id="intro"><div class="card">
  <h1>Into the ear, at ×10,000</h1>
  <p>You are 10,000 times smaller: 170 µm tall. A micrometre is a centimetre here, a millimetre 10 m, a centimetre 100 m. You stand in the bowl of someone's outer ear,
  which towers 600 m tall round you; in front of you is the mouth of the ear canal, 70 m wide, guarded by coarse hairs and globs of wax. It runs 250 m in to the eardrum.</p>
  <p>On a Quest, <b>Enter mixed reality</b>: your own room becomes a module of Concha Station, a research capsule on a deck at the canal's mouth, fitted out as a real hearing-research lab (a patch-clamp rig, a two-photon microscope, a light-sheet microscope, freezers, a cryostat, a working bench) round your walls, clear of your furniture; a door on the far wall leads further into the building. Walk into the airlock; it opens on the deck. Walk down the canal to the eardrum, a pearly membrane 90 m tall with the handle of the malleus showing through. Nothing is cut: you reach the middle ear the way air does, up the Eustachian tube from the throat (in Places), and look at the three smallest bones in the body; the inner ear, sealed in fluid inside the bone, is shown as if the bone were cleared. Press <b>T</b> (or Sound on the wrist menu) to play a tone: the drum and the bones move with it, and a wave runs along the cochlea to the place tuned to that pitch, where the hair cells light up (slowed down and hugely exaggerated). Click anything (or point and pull the trigger in VR) for a panel explaining it. <b>Enter VR</b> starts you on the deck, with a lab behind the airlock.</p>
  <p>Five rarer things are hidden about (a Demodex mite, a fibre from a cotton bud...): your field guide keeps the ones you find.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; <kbd>shift</kbd> fast &nbsp;&middot;&nbsp; <kbd>space</kbd> / <kbd>C</kbd> up / down &nbsp;&middot;&nbsp; <kbd>G</kbd> walk / fly &nbsp;&middot;&nbsp; <kbd>E</kbd> what is that? &nbsp;&middot;&nbsp; <kbd>T</kbd> tone &nbsp;&middot;&nbsp; <kbd>L</kbd> labels &nbsp;&middot;&nbsp; <kbd>M</kbd> places &nbsp;&middot;&nbsp; <kbd>F</kbd> lights<br>
  In VR: left stick walks, right stick turns (push it forward to aim a teleport arc), <b>X</b> walk / fly, <b>Y</b> next place, <b>A</b> what is that?, <b>B</b> lights; the menu on your left wrist has every place.</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + EAR[i1:]
(HERE / "ear.html").write_text(EAR.replace("__THREE__", three).replace("__SCENE__", (HERE / "ear.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote ear.html")

# Planets and stars in your room at the scale where the Earth is a baseball: make them, size them, throw them; real gravity (mixed reality)
GV = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Throw planets: gravity in your room</title>").replace("background:#c8d4d8", "background:#101216")
i0, i1 = GV.index('<div id="intro">'), GV.index('<button id="vr">')
GV = GV[:i0] + """<div id="intro"><div class="card">
  <h1>Throw planets: gravity in your room</h1>
  <p>Everything is at one scale, 1 : 172 million, where the Earth is a baseball (7.4 cm): sizes and distances alike, with real masses. A star like the Sun
  is 8.1 m across, 108 times the Earth; the smallest red dwarf 1.1 m; Jupiter 81 cm; a white dwarf about the Earth's size; a neutron star a grain of sand.
  Every body pulls on every other. Only time is sped up, 150 times at first: a planet 1.5 m from a star of the Sun's mass would go round in 15 seconds
  (at this scale 260,000 km, far closer than the Earth's real 150 million km).</p>
  <p>Make kinds of things: asteroids, rocky planets, ice giants, gas giants, brown dwarfs, stars, white dwarfs, neutron stars, black holes. Make one bigger
  or smaller and its mass changes the way nature's does (a heavier gas giant hardly grows; a heavier white dwarf shrinks), within the real range for its kind.
  Planets take on the look their temperature gives them, from the light of every star at its distance: frozen, temperate, baked, a glowing crust, a lava ocean;
  a gas giant close in becomes a hot Jupiter, dark and glowing and puffed up. Nothing stops a thrown body: it can fly as far as it goes.</p>
  <p>In mixed reality: choose a kind on the menu on your left wrist, pull the right trigger to make one in your hand, and let go of the trigger mid-swing to
  throw it. Squeeze a grip to grab one already moving. While you hold one, the right stick makes it bigger or smaller. <b>X</b> pauses; <b>Y</b> tells you about
  the one you look at. Bodies that touch merge.</p>
  <p>On a screen: choose from the list, drag on empty space to make one and throw it (let go while still moving); drag a body to throw it again; the wheel sizes it.
  <kbd>space</kbd> pause, <kbd>+</kbd>/<kbd>-</kbd> time faster/slower, <kbd>T</kbd> trails, <kbd>L</kbd> labels, right-drag or arrows to look, <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk.</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + GV[i1:]
_gv = "".join(f'const {k} = "{img(f)}";\n' for k, f in [("EARTH_JPG", "earth.jpg"), ("MOON_JPG", "moon.jpg"), ("JUPITER_JPG", "jupiter.jpg"), ("MARS_JPG", "mars.jpg"), ("MERCURY_JPG", "mercury.jpg")])
(HERE / "gravity.html").write_text(GV.replace("__THREE__", three).replace("__SCENE__", _gv + (HERE / "gravity.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote gravity.html")

# A smithy by the Fleet in 1285: your room is the forge, and the master smith teaches you to forge an iron cramp for St Paul's new choir (mixed reality)
FGH = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>The smithy by the Fleet, 1285</title>").replace("background:#c8d4d8", "background:#2a2420").replace("#intro.gone{", "#intro{overflow-y:auto;align-items:flex-start;padding:16px 0;box-sizing:border-box} #intro .card{margin:auto} #intro.gone{", 1)
i0, i1 = FGH.index('<div id="intro">'), FGH.index('<button id="vr">')
FGH = FGH[:i0] + """<div id="intro"><div class="card">
  <h1>The smithy by the Fleet, 1285</h1>
  <p>Michaelmas 1285, London. Your own room becomes a smith's workshop on the Fleet river, just outside Ludgate: a charcoal fire on a raised hearth with a
  hood over it, a great leather bellows worked by a pole, a block anvil on an elm stump, a slack tub of water, tongs and hammers on the rack. Out of the
  door and the window across the river: the Templars' water mill, and up on its hill St Paul's, where the masons are building the cathedral's new Gothic choir,
  the New Work.</p>
  <p>Cathedral builders needed smiths every day: to sharpen and re-steel the masons' chisels, and to make the ironwork of the building itself: the bars that
  carry the window glass, the hinges, the ties, and the cramps that hold stones together. Your master, Walter the smith, teaches you to forge one cramp
  for the New Work's parapet, step by step, and stops you when you go wrong:</p>
  <p>work the bellows (right grip on the pole, pull down) · take the tongs from the rack (left grip) and grip the bar (left trigger) · heat its end in the fire
  to a bright orange · take up the hammer (right grip) and draw the end to a point on the anvil, turning it between blows · hang it over the anvil's edge and
  bend it down · do the other end · straighten it · check it against the masons' mould · cool it in the tub.</p>
  <p>Too cold and it cracks; too hot and it burns; strike the bare anvil and the hammer jumps back: he'll tell you. When you want, walk into the little entry room
  against your wall: its far door opens onto the waterside by the Fleet, and London in 1285 is yours to walk.</p>
  <p><b>Mixed reality</b> (Quest 3, with your room set up in Space setup) is where the smithy is. On a screen you start outside it, by the Fleet, and can walk London.</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + FGH[i1:]
(HERE / "forge.html").write_text(FGH.replace("__THREE__", three).replace("__SCENE__", _lnph + "const FORGE_MODE = true;\n" + (HERE / "london1066.js").read_text(encoding="utf-8") + "\n" + _lpjs + "\n" + (HERE / "forge.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote forge.html")

# Home builds: your room fitted with a sink, a range, a workbench, a coffee table and your window, each carrying a real build you could make (mixed reality)
HB = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Home builds</title>").replace("background:#c8d4d8", "background:#202428")
i0, i1 = HB.index('<div id="intro">'), HB.index('<button id="vr">')
HB = HB[:i0] + """<div id="intro"><div class="card">
  <h1>Home builds</h1>
  <p>Your room, fitted with pieces of a kitchen, a garage and a living room, each carrying a finished build that you could really make, from parts sold at a
  hardware store or online and a few 3D-printed pieces: a <b>touchless faucet</b> at the sink, a <b>sous-vide cooker</b> on the counter by the range, a
  <b>cyclone dust collector</b> at the workbench, a <b>kinetic sand table</b> for a coffee table, and <b>motorized blinds</b> on your own window.</p>
  <p>Each one works. Run it and watch it: the water starts when your hand comes near the sensor, the water heats and holds its temperature, the dust spirals
  down into the bucket, the ball draws in the sand, the slats tilt. Explode it to see every part pulled out and named, the 3D-printed ones with their sizes.
  Its panel explains the engineering behind it, lists the parts and what they cost, says how it goes together, and what to be careful of.</p>
  <p><b>Mixed reality</b> (Quest 3, with your room set up in Space setup): the fixtures stand along your walls, clear of your furniture, your door and your windows,
  the table in the clearest spot, the blinds on your largest window. Point with your right hand and pull the trigger to choose a build; <b>A</b> runs it, <b>B</b> explodes it.
  Put your hand under the faucet's sensor to start the water.</p>
  <p>On a screen: click a build; <kbd>R</kbd> run, <kbd>X</kbd> exploded view, <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> panel pages, <kbd>H</kbd> a hand at the faucet,
  <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk, drag to look.</p>
  <p class="dim">Prices are typical US prices in 2026 and vary. Click to begin.</p>
</div></div>
""" + HB[i1:]
(HERE / "homebuilds.html").write_text(HB.replace("__THREE__", three).replace("__SCENE__", (HERE / "homebuilds.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote homebuilds.html")

# The soda-can machine: a buildable machine on a ceiling track carries half-drunk cans from a side table in your room to the kitchen sink (mixed reality)
SB = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>The soda-can machine</title>").replace("background:#c8d4d8", "background:#15181c")
i0, i1 = SB.index('<div id="intro">'), SB.index('<button id="vr">')
SB = SB[:i0] + """<div id="intro"><div class="card">
  <h1>The soda-can machine</h1>
  <p>A machine you could build yourself from hardware-store and online parts, finished and running. Someone sets a half-drunk can down on the coaster on
  the side table; the coaster weighs it and calls the carriage, which waits overhead on a ceiling track. It lowers a gripper on a winch line, lifts the
  can, and rolls 19 m along the track, out of everyone's way at 2.6 m, through your wall into the hallway, round two corners on turntables, through the
  dining room and into the kitchen. There it lowers the can into a cradle over the sink, which tips it out, then turns the other way and sends the empty
  can down a chute into the recycling bin. It won't lower its gripper over anyone standing beneath it.</p>
  <p>Point at any part to see what it is, about what it costs and where to get it; click it (or pull the trigger) for its card. The parts list adds it all up.</p>
  <p><b>Mixed reality</b> (Quest 3): the side table, the track and a light-lock door stand in your own room. Stand facing a wall and press "Doorway here"
  to set the door 1.4 m in front of you. Walk through the light lock into the house to follow the carriage. Left stick: walk; right stick: turn; trigger:
  point at a part or press the board's buttons; <b>A</b> pause; <b>B</b> labels.</p>
  <p>On a screen: <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk (<kbd>shift</kbd> faster), drag to look, point at parts, click for a card;
  <kbd>Space</kbd> pause, <kbd>[</kbd><kbd>]</kbd> half / double speed, <kbd>C</kbd> set a can down, <kbd>P</kbd> parts list, <kbd>L</kbd> labels.</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + SB[i1:]
(HERE / "sodabot.html").write_text(SB.replace("__THREE__", three).replace("__SCENE__", (HERE / "sodabot.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote sodabot.html")

# The Burgess Shale sea, about 508 million years ago: your room is a module of a base at the foot of the Cathedral Escarpment (mixed reality)
BG = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>The Burgess Shale sea, 508 million years ago</title>").replace("background:#c8d4d8", "background:#0e2a36")
i0, i1 = BG.index('<div id="intro">'), BG.index('<button id="vr">')
BG = BG[:i0] + """<div id="intro"><div class="card">
  <h1>The Burgess Shale sea, 508 million years ago</h1>
  <p>British Columbia, then the western edge of Laurentia, near the equator. The Cathedral Escarpment, a limestone cliff about 110 m high, drops from a
  drowned platform (a muddy shelf some 30 m down) to a muddy sea floor about 140 m deep (estimates vary). There, in a dim blue twilight and low-oxygen water,
  lived the animals of the Burgess Shale, buried now and then by storm-triggered mud flows and preserved down to their soft parts.</p>
  <p>Your room is a module of a research base on that sea floor. Out of your windows: the animals in the proportions of the fossil census from the Walcott
  Quarry. Point or look at one and its name, size and rarity appear; select it for its card. Through the light lock on your wall: the base's hall and labs, a
  corridor to the foot of the cliff, and an elevator up the cliff's face to a module at the surface, with a boat; from its ladder you can dive to the shelf.</p>
  <p><b>Mixed reality</b> (Quest 3, with your room set up): walk into the light lock to go out into the base. Left stick walk, right stick turn, trigger: an
  animal's card, <b>A</b>: elevator / helm / ladder / card, <b>B</b>: close, <b>Y</b> twice: next place, <b>X</b>: comfort vignette, left stick click: field guide.</p>
  <p>On a screen: <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk, drag to look, click an animal, <kbd>E</kbd> elevator / helm / ladder, <kbd>N</kbd> next place, <kbd>G</kbd> field guide, <kbd>M</kbd> a mud flow.</p>
  <p class="dim">Animals: Caron &amp; Jackson 2008 (the census) and the descriptions of each species; proportions from fossils, numbers per square metre are a
  scaling. Colours are guesses from living relatives. Click to begin.</p>
</div></div>
""" + BG[i1:]
(HERE / "burgess.html").write_text(BG.replace("__THREE__", three).replace("__SCENE__", (HERE / "burgess.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote burgess.html")

# A lake shore in Torridon, Scotland, about 1.0 billion years ago: your room is a module of a field station on the shore (mixed reality)
TD = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Torridon, 1.0 billion years ago: the earliest freshwater eukaryotes</title>").replace("background:#c8d4d8", "background:#1a2630")
i0, i1 = TD.index('<div id="intro">'), TD.index('<button id="vr">')
TD = TD[:i0] + """<div id="intro"><div class="card">
  <h1>Torridon, about 1.0 billion years ago</h1>
  <p>North-west Scotland, then part of Laurentia in the southern tropics or subtropics. A lake lies in a valley cut into hills of Lewisian gneiss, already
  billions of years old. Its grey muds became the Diabaig Formation, and phosphate nodules in them preserved some of the earliest eukaryotes known from
  fresh water: round cells with thick layered walls, cell clusters, and <i>Bicellum</i>, a ball of cells wrapped in long cells. There are no plants, no animals,
  no soil: the only life you can see is the microbial mats and crusts on the wet ground. The day is about 19 hours long; the Sun is about 8% dimmer; the
  Moon is a little closer; the air has too little oxygen to breathe.</p>
  <p>Your room is a module of a field station on the shore. Out of your window: the lake. Through the light lock on your wall: the station's hall, the lab
  with a microscope that shows the lake's microbes alive at their real sizes, the suit room, and the airlock out onto the shore. Outside, the land goes on
  for ever, made as you go: other lakes, mud flats, dry braided river channels of red sand and gravel, fans of breccia, and the knobbly gneiss hills. Walk,
  run, wade in and walk the lake bottom in your sealed suit, or take the station's amphibious rover. In the shallows stands the <b>shrink chamber</b>, a pod
  whose floor is the mat itself: step in and stand still, and you watch yourself made 10,000 times smaller, until you stand on the mat under its 6 mm of
  water among the cells, cyanobacteria and the eukaryotes themselves, at their real sizes and speeds. Time runs at its real rate; speed it up or slow it down in steps of two.</p>
  <p><b>Mixed reality</b> (Quest 3, with your room set up): walk into the light lock to go out into the station. Left stick walk (right grip: run), right stick turn (left/right)
  and time (up: faster, down: slower; click: pause), trigger or <b>A</b>: select (a card; the microscope: next slide), <b>B</b>: close, left grip: get in or out
  of the rover, <b>Y</b> twice when shrunk: grow back, <b>X</b>: comfort vignette, left trigger: labels, left stick click: field guide.</p>
  <p>On a screen: <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk (<kbd>Shift</kbd> run), drag to look, click or <kbd>E</kbd> select, <kbd>B</kbd> rover in / out,
  <kbd>[</kbd> <kbd>]</kbd> time slower / faster, <kbd>P</kbd> pause, <kbd>R</kbd> twice when shrunk: grow back,
  <kbd>G</kbd> field guide, <kbd>H</kbd> labels.</p>
  <p class="dim">Strother et al. 2011 and 2021; Prave 2002; Wellman &amp; Strother 2015; Stewart 2002; Mitchell &amp; Kirscher 2023. What the cells looked like
  inside, the lake's exact size and the latitude are reconstructions. Click to begin.</p>
</div></div>
""" + TD[i1:]
(HERE / "torridon.html").write_text(TD.replace("__THREE__", three).replace("__SCENE__", (HERE / "torridon.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote torridon.html")

# The Rhynie hot springs, about 407 million years ago: your room is a module of a field station among the first land plants (mixed reality)
RH = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Rhynie, 407 million years ago: the first land plants</title>").replace("background:#c8d4d8", "background:#1a2620")
i0, i1 = RH.index('<div id="intro">'), RH.index('<button id="vr">')
RH = RH[:i0] + """<div id="intro"><div class="card">
  <h1>The Rhynie hot springs, about 407 million years ago</h1>
  <p>Aberdeenshire, Scotland, in the Early Devonian, then about 28° south of the equator in the dry interior of the Old Red Sandstone continent. A broad
  valley floor: a sandy floodplain with ponds and a braided river, low hills of older rock round it, and across it hot springs, pools of near-boiling water in
  aprons of white sinter, some of them geysers. Round them grow the first land plants: knee-high forking green stems with no leaves, roots or flowers
  (<i>Rhynia</i>, <i>Aglaophyton</i>, the scale-leaved <i>Asteroxylon</i>, and others), with mites, springtails, spider-like trigonotarbids and a centipede
  among them, a few millimetres long, and small crustaceans in the ponds. The springs' silica flooded them and turned them to stone where they stood,
  cell by cell: the Rhynie chert. The day is about 21.8 hours; the Sun about 4% dimmer; the air's oxygen uncertain, and the springs give off gases: the
  station and your suit are sealed.</p>
  <p>Your room is a module of a field station beside a hot spring. Through the light lock on your wall: the station's hall, the lab with a microscope that
  shows the springs' and ponds' microbes alive, the suit room, and the airlock out onto the sinter. Outside, the land goes on for ever, made as you go: other
  springs and geysers, ponds, river sands and the hills. Walk, run, wade, or take the station's amphibious rover. Time runs at its real rate; speed it up or slow it down in steps of two.</p>
  <p><b>Mixed reality</b> (Quest 3, with your room set up): walk into the light lock to go out into the station. Left stick walk (right grip: run), right stick turn (left/right)
  and time (up: faster, down: slower; click: pause), trigger or <b>A</b>: select (a card; the microscope: next slide), <b>B</b>: close, left grip: get in or out
  of the rover, <b>X</b>: comfort vignette, left trigger: labels, left stick click: field guide.</p>
  <p>On a screen: <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk (<kbd>Shift</kbd> run), drag to look, click or <kbd>E</kbd> select, <kbd>B</kbd> rover in / out,
  <kbd>[</kbd> <kbd>]</kbd> time slower / faster, <kbd>P</kbd> pause, <kbd>G</kbd> field guide, <kbd>H</kbd> labels.</p>
  <p class="dim">Trewin &amp; Rice 2004; Rice et al. 2002; Edwards, Kenrick &amp; Dolan 2018; Kerp 2018; Dunlop &amp; Garwood 2018; Fayers &amp; Trewin 2004; Krings et al. 2018.
  The springs' layout, the plants' exact density and colours, and the animals' behaviour are reconstructions. Click to begin.</p>
</div></div>
""" + RH[i1:]
(HERE / "rhynie.html").write_text(RH.replace("__THREE__", three).replace("__SCENE__", (HERE / "rhynie.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote rhynie.html")

# A C. elegans embryo at 10,000 times life size on your table, from the zygote to about 355 cells, as filmed (mixed reality)
EL = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>A C. elegans embryo, 10,000 times life size</title>").replace("background:#c8d4d8", "background:#0b0d10")
i0, i1 = EL.index('<div id="intro">'), EL.index('<button id="vr">')
EL = EL[:i0] + """<div id="intro"><div class="card">
  <h1>A worm embryo, 10,000 times life size</h1>
  <p>The egg of the nematode <i>Caenorhabditis elegans</i> is about 50 µm long; here it is half a metre, on your table. Watch it go from one cell, the
  zygote, to a worm hatching about 14 hours later. Up to about 355 cells (four or five hours) it is one real embryo exactly as filmed under a microscope, every
  nucleus traced minute by minute; after that, when no film can follow every cell, it is drawn from the worm's anatomy: the skin closing over it, the bean, the
  comma, folding 1.5, 2 and 3 times inside the egg, twitching, the pharynx pumping, and hatching as a larva 250 µm long (2.5 m here). Then it crawls
  onto your floor and grows through four larval stages, molting four times, to an adult about 1.25 mm long: 12.5 m here, curving round you, with eggs inside.
  Every cell of this worm has a name and the same fate in every embryo, so each cell here is coloured by what its descendants will become: nerve cells,
  skin, muscle, the pharynx, the gut, the germ line, or cells that die on schedule.</p>
  <p>Point at a cell for its name and what it will make; select it to follow its family through the divisions while the rest fade. Watch the two gut
  cells sink inside at about 28 cells, the start of gastrulation.</p>
  <p><b>Mixed reality</b> (Quest 3, with your room set up): the embryo appears on your table. Trigger: a cell, <b>A</b>: play/pause, right stick: through time,
  left stick: speed, <b>B</b>: colours, <b>X</b>: nuclei, left stick click: cut it open, <b>Y</b>: clear, grip near the egg: pick it up and turn it.</p>
  <p>On a screen: drag to turn round it, wheel to zoom, click a cell, <kbd>Space</kbd> play/pause, <kbd>←</kbd><kbd>→</kbd> time, <kbd>C</kbd> colours, <kbd>N</kbd> nuclei, <kbd>K</kbd> cut it open.</p>
  <p class="dim">Data: EPIC (Waterston lab; Bao et al. 2006, Murray et al. 2012), the embryonic lineage of Sulston et al. 1983 via the WormGUIDES parts list.
  Cell outlines are drawn round the traced nuclei. Click to begin.</p>
</div></div>
""" + EL[i1:]
(HERE / "elegans.html").write_text(EL.replace("__THREE__", three).replace("__SCENE__", (HERE / "elegans.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote elegans.html")

# The fruit fly Drosophila melanogaster developing at 10,000 times life size on your floor, from the fertilized egg to the adult fly (mixed reality)
DM = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>A fruit fly develops, 10,000 times life size</title>").replace("background:#c8d4d8", "background:#0b0d10")
i0, i1 = DM.index('<div id="intro">'), DM.index('<button id="vr">')
DM = DM[:i0] + """<div id="intro"><div class="card">
  <h1>A fruit fly embryo, cell by cell, 10,000 times life size</h1>
  <p>The egg of <i>Drosophila melanogaster</i> is half a millimetre long; here it is 5 m, lying on your floor, and every cell is about 5 cm across. Watch it
  from fertilization to hatching (about 22 hours at 25 °C): the egg's and sperm's nuclei meeting, thirteen fast divisions of nuclei with no cells
  between them, the nuclei moving to the surface, about 6,000 cells forming round them with the body plan written across them in stripes of gene
  activity; then gastrulation and the germband stretching round the back, filmed; then segments, dorsal closure, the organs, the first movements, and the
  larva tearing its way out.</p>
  <p>What is real: the blastoderm (about 3 h) is one embryo measured nucleus by nucleus with the activity of its patterning genes (Fowlkes et al. 2008);
  gastrulation and germband extension (3 h to 5 h 30) are a living embryo filmed with a light-sheet microscope, every nucleus tracked (Amat et al. 2014).
  The other stages are drawn cell by cell from the published anatomy and timetable, and say so.</p>
  <p><b>Mixed reality</b> (Quest 3): <b>A</b> play/pause, right stick: through time, left stick: speed, <b>B</b>: next gene stain, left stick click: cut open.</p>
  <p>On a screen: drag to walk round, wheel to zoom, <kbd>Space</kbd> play/pause, <kbd>←</kbd><kbd>→</kbd> time, <kbd>G</kbd> gene stain, <kbd>K</kbd> cut open.</p>
  <p class="dim">Data: BDTNP Virtual Embryo (Fowlkes et al. 2008); cell tracks from Amat et al. 2014 (Nature Methods), via the Virtual Embryo Zoo (CZ Biohub).
  Stages and times: Campos-Ortega &amp; Hartenstein; FlyBase. Click to begin.</p>
</div></div>
""" + DM[i1:]
(HERE / "drosophila.html").write_text(DM.replace("__THREE__", three).replace("__SCENE__", (HERE / "drosophila.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote drosophila.html")

# A glass of water at 10,000 times life size on your floor: a simulation of the microbes that get into it and multiply, at real rates (mixed reality)
GL = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>A glass of water, 10,000 times life size</title>").replace("background:#c8d4d8", "background:#0b0d10")
i0, i1 = GL.index('<div id="intro">'), GL.index('<button id="vr">')
GL = GL[:i0] + """<div id="intro"><div class="card">
  <h1>A glass of water, 10,000 times life size</h1>
  <p>A simulation. A drinking glass 244 µm tall, about the size of the dot on this i, stands on your floor 2.44 m tall (8 ft), holding 3.4 nanolitres of
  tap water. A micrometre is a centimetre here: a bacterium is 1 to 2 cm, a yeast 5 cm, an amoeba 25 cm.</p>
  <p>Nothing is scripted. Microbes get in the ways they really do, at measured rates: tap water's own bacteria (10,000-100,000 per mL, so this glass
  usually starts with none), particles settling out of the room's air through its 174 µm mouth (skin flakes, dust grains, mould spores, yeasts, algae,
  amoeba cysts, a few of them carrying bacteria), and droplets when you talk, cough or sneeze over it. Each cell grows, divides, moves and dies at its own
  species' rates, limited by the food actually in the water: plain tap water has very little. In a typical home a glass this small usually catches
  nothing for days; run it faster to see months.</p>
  <p>Time runs continuously from when the glass was filled. Halve or double the speed, from half speed to about 12 days a second. Brownian motion,
  swimming and settling follow the physics (Stokes-Einstein, Stokes). Sources are in the readout and the code. A real drop this small would dry up in
  seconds, so this glass stands in air saturated with water vapour.</p>
  <p><b>Mixed reality</b> (Quest 3): the glass stands on your floor in front of you. Left stick ← →: half / double speed; <b>A</b>: pause; <b>B</b>: labels;
  right trigger: press a button on the instrument board, or point at something for its card.</p>
  <p>On a screen: drag to walk round, wheel to zoom, <kbd>PgUp</kbd><kbd>PgDn</kbd> look higher or lower, <kbd>Space</kbd> pause, <kbd>[</kbd><kbd>]</kbd>
  or <kbd>−</kbd><kbd>+</kbd> half / double speed, <kbd>L</kbd> labels, click something for its card; the buttons at the bottom talk, cough or sneeze
  over the glass, change the room and the light, add juice, or pour a new glass.</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + GL[i1:]
(HERE / "glass.html").write_text(GL.replace("__THREE__", three).replace("__SCENE__", (HERE / "glass.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote glass.html")

# Microbes in your room at 10,000 times life size, with a pencil tip through the ceiling for scale (mixed reality)
MZ = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Microbes in your room, 10,000 times life size</title>").replace("background:#c8d4d8", "background:#0b0d10")
i0, i1 = MZ.index('<div id="intro">'), MZ.index('<button id="vr">')
MZ = MZ[:i0] + """<div id="intro"><div class="card">
  <h1>Microbes in your room, 10,000 times life size</h1>
  <p>A micrometre is a centimetre here. Bacteria are 1 to 2 cm long, a yeast 5 cm, a green alga 10 cm, Euglena half a metre, a Paramecium 2 m. Seventeen
  kinds share your room at their true sizes: E. coli, Staphylococcus, Streptococcus, Bacillus, Vibrio, a spirochete, Caulobacter, Anabaena, viruses (T4
  phages on a few E. coli), yeast, Chlamydomonas, Euglena, a diatom, Paramecium, Vorticella, Acanthamoeba and, for comparison, a rotifer (a tiny animal).</p>
  <p>For scale, the tip of a sharpened pencil comes down through your ceiling: its point, about 35 µm in radius, is a rounded end 70 cm across here, and
  the rest of the pencil would reach 1.75 km up.</p>
  <p>Each moves at its real speed (most are fast at this size: slow time down to watch them) and divides at its real rate (speed time up to watch that).
  Licence: they float in your room's air as if it were water with food in it.</p>
  <p><b>Mixed reality</b> (Quest 3): they fill your real room, fitted to your walls and ceiling from Space Setup (or your Guardian boundary). Walk
  among them. Left stick ← →: half / double speed; <b>A</b>: pause; <b>B</b>: labels; trigger: point at one for its card, or press the board's buttons.</p>
  <p>On a screen: drag to look round, wheel to move in, <kbd>Space</kbd> pause, <kbd>[</kbd><kbd>]</kbd> half / double speed, <kbd>L</kbd> labels, click one for its card.</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + MZ[i1:]
(HERE / "microbes.html").write_text(MZ.replace("__THREE__", three).replace("__SCENE__", (HERE / "microbes.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote microbes.html")

# Protein molecules in your room at 10,000,000 times life size, with an atomic force microscope's tip through the ceiling for scale (mixed reality)
PR = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Proteins in your room, 10 million times life size</title>").replace("background:#c8d4d8", "background:#0b0d10")
i0, i1 = PR.index('<div id="intro">'), PR.index('<button id="vr">')
PR = PR[:i0] + """<div id="intro"><div class="card">
  <h1>Proteins in your room, 10 million times life size</h1>
  <p>A nanometre is a centimetre here (an atom is a few millimetres). Your room becomes a place in the body, and the proteins there do their jobs at
  their real rates, in their real shapes (about 95 structures that scientists measured, from the Protein Data Bank), crowded together as in a real cell. Fifteen places; "next place" moves on:</p>
  <p>inside a <b>red blood cell</b> (hemoglobin taking up oxygen) · a <b>nerve membrane</b> during an impulse (potassium streaming through channels) ·
  an <b>axon</b> (kinesin towing a vesicle) · the <b>cytoplasm</b> (GroEL, the proteasome, adenylate kinase opening and closing, calmodulin, ferritin) ·
  your <b>airway</b> (antibodies grabbing a coronavirus) · a <b>muscle fibre</b> (myosin pulling actin) · the <b>nucleus</b> (RNA polymerase reading a
  gene) · a <b>kidney membrane</b> (water through aquaporins) · a <b>mitochondrion</b> (complexes I to IV pumping protons, ATP synthase spinning) ·
  a <b>synapse</b> (a vesicle fusing, acetylcholine opening receptors) · <b>ribosomes</b> making a protein · the ten enzymes of <b>glycolysis</b> ·
  <b>blood plasma</b> (albumin, antibodies, fibrinogen, insulin) · the <b>small intestine</b> (amylase and trypsin cutting food) · a <b>liver cell</b>
  (alcohol dehydrogenase, cytochrome P450).</p>
  <p>For scale, the tip of an atomic force microscope (the instrument that feels single molecules) comes down through your ceiling: its point is 20 cm
  across here. Each place starts at a speed of time where its event can be seen, from billionths of a second each second (tumbling, ions) to an
  eighth of a second (a gene being read). "Hold still" stops the Brownian motion, a viewing aid. Licence: they float in your room's air as if it were water.</p>
  <p><b>Mixed reality</b> (Quest 3): fitted to your walls and ceiling. Left stick ← →: half / double speed; <b>A</b>: pause; <b>B</b>: labels;
  trigger: point at one for its card, or the board's buttons (next place, hold still).</p>
  <p>On a screen: drag to look round, wheel to move in, <kbd>Space</kbd> pause, <kbd>[</kbd><kbd>]</kbd> half / double speed, <kbd>L</kbd> labels, click one for its card.</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + PR[i1:]
(HERE / "proteins.html").write_text(PR.replace("__THREE__", three).replace("__SCENE__", (HERE / "proteins.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote proteins.html")

# "From Magic to Mechanics" in mixed reality: the talk on a giant card on your wall, each network's banner as 3-D blocks along the other walls, and the
# network on the card working in the middle of the room (content pulled from ~/Desktop/baby_llm/site by /tmp/mx/extract.py)
MX = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>From Magic to Mechanics, in your room</title>").replace("background:#c8d4d8", "background:#0b0e14")
i0, i1 = MX.index('<div id="intro">'), MX.index('<button id="vr">')
MX = MX[:i0] + """<div id="intro"><div class="card">
  <h1>From Magic to Mechanics, in your room</h1>
  <p>Demystifying AI on a napkin, as a talk you can stand inside. The giant card on your wall is the site itself, live: every page, the napkin's
  handwritten sheets and their neat rewrites, the slides, every step of every walkthrough, clickable and scrollable as on a screen.
  Along your other walls, each network's banner as 3-D blocks with signals flowing through them. Round the middle of the room, climbing, the
  self-attention page's transformer block done as what it is: matrix multiplications, each a box with A on its side, B on its top and C on its front,
  the products of every row and column meeting inside it and adding up into C, with the site's own numbers (the MLP page's example, forward and
  back, the same way; the CNN's kernel sliding over its picture). The step open on the site lights up and runs; point at a block or a box to open its step.</p>
  <p><b>Mixed reality</b> (Quest 3): fitted to the room you are standing in. Trigger: click on the site, or on a block or box for its step; the beam hovers;
  stick ↑ ↓ scrolls the page; <b>A</b> / <b>B</b>: the site's → / ← (next and previous step); <b>X</b>: back. Under the card: back, home, scroll, step buttons.</p>
  <p>On a screen: click the card to use the site, the wheel over it scrolls, <kbd>←</kbd><kbd>→</kbd> are the site's step keys, <kbd>P</kbd> shows the site
  full-window for presenting; drag to look round, wheel to move in.</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + MX[i1:]
(HERE / "mechanics.html").write_text(MX.replace("__THREE__", three).replace("__SCENE__", (HERE / "mechanics.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote mechanics.html")

# A crumb of apple at 10,000 times life size on your floor: its cells, browning and drying, and the microbes on it, simulated at real rates (mixed reality)
AP = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>A crumb of apple, 10,000 times life size</title>").replace("background:#c8d4d8", "background:#0b0d10")
i0, i1 = AP.index('<div id="intro">'), AP.index('<button id="vr">')
AP = AP[:i0] + """<div id="intro"><div class="card">
  <h1>A crumb of apple, 10,000 times life size</h1>
  <p>A simulation. A crumb from the edge of a slice of a red apple, 320 by 240 by 220 µm, smaller than a grain of salt, lies on the floor. Here it
  is 3.2 m long and 2.2 m high, on your floor. A micrometre is a centimetre here: the apple's cells are what you see. Its skin is a waxy cuticle over small
  red cells; behind them the flesh is a few big, thin-walled cells, 1.5 to 2 m across, full of sap, with air between them. Where the knife went through,
  cells are cut open.</p>
  <p>Nothing is scripted. The cut cells' juice spreads and browns (the enzyme polyphenol oxidase meets the apple's phenolics and oxygen), and the crumb
  loses water to the room's air at the rate physics allows: something this small has very little water to lose, so at ordinary room humidity it dries
  to a brown, leathery chip in minutes. Microbes on the apple's skin and arriving from the air, a breath or a fingertip grow only as water activity,
  sugar, acidity and temperature allow, at measured rates. At ordinary room humidity a crumb this small dries before anything can grow on it; set the
  humidity to 95-98% to watch yeasts bud and blue mould spread (dab it with a bit of mouldy apple to give it spores). Sources are in the readout and the code.</p>
  <p><b>Mixed reality</b> (Quest 3): the crumb lies on your floor in front of you. Left stick ← →: half / double speed; <b>A</b>: pause; <b>B</b>: labels;
  right trigger: press a button on the instrument board, or point at something for its card.</p>
  <p>On a screen: drag to walk round, wheel to zoom, <kbd>PgUp</kbd><kbd>PgDn</kbd> look higher or lower, <kbd>Space</kbd> pause, <kbd>[</kbd><kbd>]</kbd>
  or <kbd>−</kbd><kbd>+</kbd> half / double speed, <kbd>L</kbd> labels, click something for its card; the buttons set the room's humidity and temperature,
  breathe, cough, sneeze or touch it, dab it with mouldy apple, or cut a new crumb.</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + AP[i1:]
(HERE / "apple.html").write_text(AP.replace("__THREE__", three).replace("__SCENE__", (HERE / "apple.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote apple.html")

# Machines ancient and modern, life size and working, in your room (mixed reality)
TC = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Machines ancient and modern, in your room</title>").replace("background:#c8d4d8", "background:#202428")
i0, i1 = TC.index('<div id="intro">'), TC.index('<button id="vr">')
TC = TC[:i0] + """<div id="intro"><div class="card">
  <h1>Machines ancient and modern, in your room</h1>
  <p>Working machines at their real size, one at a time, on your floor in mixed reality: a fighter's jet engine (a Pratt & Whitney F100) cut open, with its spools spinning,
  the air heating through it and the afterburner lit; a Roman ballista to wind back and loose; Bronze Age casting with pot bellows, a crucible and a stone mould;
  a river turning a waterwheel whose cams work the bellows of a blacksmith's forge; a car's four-cylinder engine; a five-speed manual gearbox;
  a medieval tower clock seen from inside, with its verge and foliot, striking the hours on a bell; Gutenberg's printing press; Archimedes' screw;
  Morse's telegraph; a treadle sewing machine; and Babbage's Difference Engine No. 2.</p>
  <p>Point at a spot on your floor and pull the trigger to set the machine there. Then work it with your hands: grab with the grip to pick things up, turn cranks and windlasses and pull levers;
  poke buttons, or point at them and pull the trigger. A sign beside each machine tells you what it is and what to try. The wrist menu lists every machine, names the parts and slows the fast ones down.</p>
  <p>On a computer: drag to walk round it, scroll to come closer, pick and run machines from the list. <kbd>←</kbd><kbd>→</kbd> change machine, <kbd>N</kbd> part names, <kbd>S</kbd> slow motion.</p>
  <p class="dim">Concrete floor texture: ambientCG (CC0). Click to begin.</p>
</div></div>
""" + TC[i1:]
_cc2 = "const CC0 = {" + ", ".join(f'{k}: "{img("cc0_" + k + ".jpg")}"' for k in ["concrete"]) + "};\n"
(HERE / "tech.html").write_text(TC.replace("__THREE__", three).replace("__SCENE__", _cc2 + (HERE / "tech.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote tech.html")

# Neanderthals at Neumark-Nord, about 125,000 years ago (VR)
ND = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Neanderthals at Neumark-Nord, 125,000 years ago</title>").replace("background:#c8d4d8", "background:#2a2418")
i0, i1 = ND.index('<div id="intro">'), ND.index('<button id="vr">')
ND = ND[:i0] + """<div id="intro"><div class="card">
  <h1>Neanderthals at Neumark-Nord, 125,000 years ago</h1>
  <p>A summer's day by a small lake near what is now Halle, in Germany, in the warm Eemian interglacial. A Neanderthal group of eight works the carcass of a
  straight-tusked elephant: cutting meat, smashing bones for marrow and fat, knapping flint, keeping the fire. At noon they eat; in the afternoon the men stalk fallow deer
  and the women and the child gather plants while the old man renders fat; in the evening they eat and talk round the fire while hyenas circle the carcass; at night they sleep.
  At this lake, archaeologists found the butchered bones of about 70 such elephants.</p>
  <p>Walk among them unseen, follow one of them through the day, swim across the lake, and look at any animal, tree or person to see what it is.
  The time runs 30 times fast (a day in 48 minutes): change it in the menu.</p>
  <p><b>No one knows how Neanderthals spoke:</b> the words are an invented language, and the subtitles give a translation of the kinds of things people doing this plausibly said.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk (<kbd>shift</kbd> to hurry), drag to look; the list on the right goes places, follows people and sets the time. In VR: left stick walks, right stick turns in steps, the left-wrist menu does the rest.</p>
  <p class="dim">Grass photo texture: ambientCG (CC0). Globe: NASA Blue Marble. Click to begin.</p>
</div></div>
""" + ND[i1:]
_cc3 = "const CC0 = {" + ", ".join(f'{k}: "{img("cc0_" + k + ".jpg")}"' for k in ["grass", "concrete"]) + "};\n"
(HERE / "neanderthals.html").write_text(ND.replace("__THREE__", three).replace("__SCENE__", _cc3 + f'const EARTH_JPG = "{img("earth.jpg")}";\n' + (HERE / "neanderthals.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote neanderthals.html")

# Catch on other worlds: play catch in VR under the gravity of Earth, the Moon, Mars, Jupiter, the Sun or zero g
CT = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Catch on other worlds</title>").replace("background:#c8d4d8", "background:#141822")
i0, i1 = CT.index('<div id="intro">'), CT.index('<button id="vr">')
CT = CT[:i0] + """<div id="intro"><div class="card">
  <h1>Catch on other worlds</h1>
  <p>Play catch with a partner under the gravity of Earth, the Moon, Mars, Jupiter (on a deck floating at the cloud tops), the Sun (a fantasy
  platform in the photosphere, at 28 times Earth's gravity) or zero g (inside a space station). The ball flies with that world's gravity and
  through that world's air. Throw a baseball or an American football, standard or made to weigh on that world what it weighs on Earth.</p>
  <p><b>In VR</b> your controllers are your hands: catch the ball when it reaches either hand, then hold the trigger (or grip), swing, and let go to
  throw. The menu is on your left wrist: point at it with your right hand and pull the trigger. Your controllers buzz on a catch, harder for a
  heavier, faster ball.</p>
  <p><b>Without a headset:</b> drag to look; hold the mouse button to wind up and let go to throw where you look; the ball is caught when it
  reaches you. The menu is at the top left; <kbd>1</kbd>-<kbd>6</kbd> worlds, <kbd>B</kbd> ball, <kbd>H</kbd> weight, <kbd>R</kbd> ball to you.</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + CT[i1:]
(HERE / "catch.html").write_text(CT.replace("__THREE__", three).replace("__SCENE__", (HERE / "catch.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote catch.html")

# Building a platform-framed house, step by step
HS = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Building a platform-framed house</title>").replace("background:#c8d4d8", "background:#1a1e24")
i0, i1 = HS.index('<div id="intro">'), HS.index('<button id="vr">')
HS = HS[:i0] + """<div id="intro"><div class="card">
  <h1>Building a platform-framed house</h1>
  <p>A two-storey house, 28 by 40 ft on a full basement, built step by step from the staked lot to the finished house: excavation, footings,
  foundation walls, sills and beam, the first floor platform, walls framed flat and tilted up, the second platform, its walls, roof trusses,
  sheathing, stairs, windows, roofing, the rough-in of pipes, wires and ducts, insulation, drywall, siding, and the finish. Every piece is at
  its true size and spacing, and the crews who really do each job are there with their equipment (excavator, mixer and pump trucks, telehandler, crane, roofing conveyor, insulation blower...), doing it: walk up and watch. Walk anywhere: floors and stairs carry you as soon as they are built.</p>
  <p>Platform framing builds each storey as a platform (joists and subfloor) on top of the walls below, then frames the next walls on it.
  About nine in ten new American houses are wood-framed, and nearly all of those are platform-framed; most of the rest are concrete block or
  insulated concrete (common in Florida and the Southwest), with a few steel-framed, panelised or timber-framed.</p>
  <p><kbd>N</kbd>/<kbd>→</kbd> next step &nbsp;&middot;&nbsp; <kbd>P</kbd>/<kbd>←</kbd> back &nbsp;&middot;&nbsp; <kbd>space</kbd> replay &nbsp;&middot;&nbsp; <kbd>X</kbd> x-ray (hide the coverings to see the frame) &nbsp;&middot;&nbsp; <kbd>R</kbd> work the toilet, faucet, light or thermostat in the house next door, <kbd>I</kbd> go inside it &nbsp;&middot;&nbsp; <kbd>M</kbd> journeys through the pipes and wires, at your own pace or in real time (<kbd>V</kbd> comfort vignette) &nbsp;&middot;&nbsp; <kbd>L</kbd> name tags &nbsp;&middot;&nbsp; <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk, drag to look, <kbd>shift</kbd> run &nbsp;&middot;&nbsp; <kbd>G</kbd> fly (<kbd>Q</kbd>/<kbd>E</kbd> down/up) &nbsp;&middot;&nbsp; <kbd>0</kbd>-<kbd>9</kbd> places<br>
  In VR: left stick walk, right stick turn (and up/down when flying), <b>A</b> next step, <b>B</b> back, right trigger replay (or, next door, work the fixture you are standing at; right grip goes inside it, with a menu of journeys), <b>X</b> x-ray, <b>Y</b> places, click the left stick to fly, click the right stick for name tags; the step's explanation and who is working are on your left wrist</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + HS[i1:]
(HERE / "house.html").write_text(HS.replace("__THREE__", three).replace("__SCENE__", (HERE / "house.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote house.html")

# Lost in the Shawnee Hills: survive in the woods of southern Illinois until rescue
WL = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Lost in the Shawnee Hills</title>").replace("background:#c8d4d8", "background:#161a12")
i0, i1 = WL.index('<div id="intro">'), WL.index('<button id="vr">')
WL = WL[:i0] + """<div id="intro"><div class="card">
  <h1>Lost in the Shawnee Hills</h1>
  <p>You went for a walk in the Shawnee National Forest in southern Illinois, left the trail, and now you don't know where you are. Your phone is
  dead. You have only the clothes you are wearing. Someone will report you missing, and searchers will find you on the afternoon of the third
  day. One day passes in an hour. Until then, stay alive, and then learn to be comfortable: the field guide on your wrist teaches what matters, in the order it matters.</p>
  <p>The forest goes on as far as you walk: oak and hickory ridges, creek valleys with sandstone bluffs and sycamores, old fields growing back
  in cedar, and the traces of people. Look at anything to learn what it is and what it is good for.</p>
  <p><b>Choose the season:</b></p>
  <p><button class="season" data-s="fall">Late October</button> <button class="season" data-s="summer">July</button> <button class="season" data-s="winter">January</button></p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk, drag to look, <kbd>shift</kbd> hurry, <kbd>V</kbd> comfort vignette, <kbd>P</kbd> pause.
  In VR: pick the season here first, then Enter VR. Left stick walks, right stick snap-turns, left trigger hurries, <b>Y</b> toggles the comfort vignette; the field guide is on your left wrist.</p>
</div></div>
<style>.season{font:16px Georgia,serif;padding:8px 16px;margin:2px;border-radius:8px;border:1px solid #8a7a50;background:#2a2a1e;color:#f0e8d0;cursor:pointer}.season.on{background:#6a5a2a}</style>
<script>addEventListener("DOMContentLoaded",()=>{for(const b of document.querySelectorAll(".season")){b.onclick=e=>{e.stopPropagation();document.querySelectorAll(".season").forEach(x=>x.classList.remove("on"));b.classList.add("on");window.SEASON_PICK=b.dataset.s;if(window.beginGame&&!navigator.xr)beginGame(b.dataset.s);else if(window.beginGame){navigator.xr.isSessionSupported("immersive-vr").then(ok=>{if(!ok)beginGame(b.dataset.s);});}};}});</script>
""" + WL[i1:]
(HERE / "wild.html").write_text(WL.replace("__THREE__", three).replace("__SCENE__", (HERE / "wild.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote wild.html")

# The first World Series, Game 1: Boston, October 1, 1903
WS = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>The first World Series, 1903</title>").replace("background:#c8d4d8", "background:#1e1a14")
i0, i1 = WS.index('<div id="intro">'), WS.index('<button id="vr">')
WS = WS[:i0] + """<div id="intro"><div class="card">
  <h1>The first World Series, Game 1</h1>
  <p>Thursday, October 1, 1903, at the Huntington Avenue Baseball Grounds in Boston: the Boston Americans, champions of the new American League,
  against the Pittsburgh Pirates, champions of the National League, in the first "World's Championship Series." Cy Young pitches for Boston,
  Deacon Phillippe for Pittsburgh. 16,242 people paid to get in, thousands more than the park could seat, and the overflow stood in the outfield behind ropes.</p>
  <p>You arrive on Rogers Street. Buy a ticket at the window, go in through the gate, buy a score card or peanuts, and walk anywhere or sit in any empty seat.
  Look at a player, the umpires or anything in the park to learn about it. The park, the crowd, the uniforms and the prices are rebuilt from the records
  of the day; every play of the game will come from the official play-by-play.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk, drag to look, <kbd>shift</kbd> hurry, <kbd>E</kbd> buy, sit or stand, <kbd>V</kbd> comfort vignette, <kbd>G</kbd> skip to the first pitch.
  In VR: left stick walks, right stick snap-turns, right trigger buys, sits or stands, <b>Y</b> comfort vignette; your money and what you're looking at are on your left wrist, your score card in your right hand.</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + WS[i1:]
(HERE / "ws1903.html").write_text(WS.replace("__THREE__", three).replace("__SCENE__", (HERE / "ws1903.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote ws1903.html")

# A hole through the floor, in mixed reality: the rock under Glen Carbon, Illinois
HL = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>A hole through the floor: the rock under Glen Carbon</title>").replace("background:#c8d4d8", "background:#1a1c1e")
i0, i1 = HL.index('<div id="intro">'), HL.index('<button id="vr">')
HL = HL[:i0] + """<div id="intro"><div class="card">
  <h1>A hole through the floor</h1>
  <p>A round hole 5 ft across opens in the living-room floor of a 1980s ranch house in Glen Carbon. As you ride down, the room stays where it is and rises above you. A round lift with a railing takes you down through a basement and on down a shaft lit by lamps every 10 ft,
  through the real layers of rock under Glen Carbon, Illinois: ice-age loess and till, the shales, limestones and coals of the Pennsylvanian
  (Glen Carbon's mines worked the Herrin Coal, about 90 ft down; the shaft cuts into one, Madison Coal's Mine No. 2, and you can step off and explore it), the Mississippian limestones full of crinoids, and on down past the
  Devonian, Silurian, Ordovician and Cambrian to the granite floor of the continent, then on through the deep crust to the mantle, 58 km (36 miles) down here. Each layer is at its real depth, with the fossils and rocks found in it set in the wall, and a thermometer on the lift shows how hot the rock gets. Press AUTO for an automatic tour that stops at every layer and landmark (about 20 minutes to the mantle).</p>
  <p>On a Quest there are two buttons. <b>Enter VR</b> puts you in the living room, and it rises above you as you ride down. <b>Enter mixed reality</b> stands a round booth over a hole in your own floor: step in onto the lift, press DOWN, and the door slides shut behind you before you go down, so your room is hidden and the booth rises away above you.
  Step onto the lift, point at its yellow control box and pull the trigger on UP, STOP or DOWN (or hold the right stick); the menu and the layer you are in are on your left wrist.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk, drag to look, <kbd>R</kbd> lift up, <kbd>F</kbd> lift down, <kbd>space</kbd> stop, <kbd>[</kbd> <kbd>]</kbd> layer by layer, <kbd>V</kbd> comfort vignette.</p>
  <p class="dim">Layers to 770 ft: Illinois State Geological Survey, Bethalto Quadrangle. Deeper layers: regional Illinois Basin column, approximate. The basement is made up. Click to begin.</p>
</div></div>
""" + HL[i1:]
import base64, json as _json
_ht = {p.name: "data:image/jpeg;base64," + base64.b64encode(p.read_bytes()).decode() for p in sorted((HERE / "tex" / "hole").glob("*.jpg"))}
(HERE / "hole.html").write_text(HL.replace("__THREE__", three).replace("__SCENE__", (HERE / "hole.js").read_text(encoding="utf-8").replace("__HOLE_TEX__", _json.dumps(_ht))), encoding="utf-8")
print("  wrote hole.html")

# A house on Europa: Europa's surface outside the windows, and the hole's lift going 20 km down through the ice to a window over the ocean
EU = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>A house on Europa: down through the ice to the ocean</title>").replace("background:#c8d4d8", "background:#000000")
i0, i1 = EU.index('<div id="intro">'), EU.index('<button id="vr">')
EU = EU[:i0] + """<div id="intro"><div class="card">
  <h1>A house on Europa</h1>
  <p>Your house stands on Jupiter's moon Europa, at Tara Regio (10° S, 75° W): chaos terrain, where blocks of the icy crust broke apart and froze again, stained by salt. Out of the windows: the cracked ice plain, a black sky, a small Sun, and Jupiter, 24 times as wide as a full Moon, hanging still above the horizon.</p>
  <p>A round hole 5 ft across opens in the living-room floor, with a lift in it. It goes down through a basement and on through 20 km (12 miles) of ice: frost battered by Jupiter's radiation, salty rubble, the brittle cold lid, slushy ice round a possible brine lake, warmer ice that slowly churns, and at the bottom ice frozen from the ocean itself. The lift's floor and the bottom of the shaft are clear acrylic over the ocean, lit by lamps. A small submarine waits below: board it to explore the underside of the ice, or dive 100 km to the seafloor.</p>
  <p>On a Quest: <b>Enter VR</b> puts you in the house on Europa. <b>Enter mixed reality</b> stands a booth over a hole in your own floor (your own room, so no Europa outside your windows; the shaft and the ocean are the same). Point at the lift's yellow box and pull the trigger on UP, STOP or DOWN; the menu is on your left wrist.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk, drag to look, <kbd>R</kbd> lift up, <kbd>F</kbd> lift down, <kbd>space</kbd> stop, <kbd>T</kbd> tour, <kbd>B</kbd> board the submarine at the bottom, <kbd>M</kbd> dive, <kbd>V</kbd> comfort vignette.</p>
  <p class="dim">The ice layers follow current models and are uncertain: the shell may be a few km or more than 30 km thick. Nothing alive is shown, since no one knows if anything lives there. The vents on the seafloor are a guess. Jupiter and Europa maps: NASA/JPL. The house is made up. Click to begin.</p>
</div></div>
""" + EU[i1:]
(HERE / "europa.html").write_text(EU.replace("__THREE__", three).replace("__SCENE__", f'const JUPITER_JPG = "{img("jupiter.jpg")}";\nconst EU_SNOW_JPG = "{img("eu_plate.jpg")}";\nconst EU_SNOW_N_JPG = "{img("eu_plate_n.jpg")}";\n' + (HERE / "europa.js").read_text(encoding="utf-8").replace("__HOLE_TEX__", "{}")), encoding="utf-8")
print("  wrote europa.html")

# Mixed reality: your room is a car of a modern train from Uruk to Giza about 2560 BC, invisible to the people of the time
TR = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>The train from Uruk to Giza, about 2560 BC</title>").replace("background:#c8d4d8", "background:#d8ccb4").replace("#intro.gone{", "#intro{overflow-y:auto;align-items:flex-start;padding:16px 0;box-sizing:border-box} #intro .card{margin:auto} #intro.gone{", 1)
i0, i1 = TR.index('<div id="intro">'), TR.index('<button id="vr">')
TR = TR[:i0] + """<div id="intro"><div class="card">
  <h1>The train to Giza, about 2560 BC</h1>
  <p>Your room becomes a car of a modern train that no one in the ancient world can see: its rails, its stations and you are invisible. It leaves Uruk in Sumer on a spring morning, late in the reign of the pharaoh Khufu, and runs about 1,900 km up the Euphrates, across Syria, down the coast of the Levant, over the north of Sinai and into Egypt, to Giza, where Khufu's great pyramid stands newly finished in white limestone.</p>
  <p>On the way: Uruk's great wall and the White Temple, Nippur, Kish, the bitumen springs of Hit, the round city of Mari, Ebla, Byblos loading cedar for Egypt, Megiddo, the Delta, Heliopolis; farmers cutting barley, flocks, donkey caravans (no camels or horses yet), reed boats and Nile ships. Every place is marked known, inferred or typical.</p>
  <p><b>Mixed reality</b> (Quest 3): the windows you marked in your space setup become the train's windows (if none are marked, windows are added to your long walls), and train fittings appear on your walls: a luggage rack, the next-station sign, the route map. <b>VR</b>: a train car. The train accelerates, cruises at 241 km/h and brakes like a modern intercity train, stopping at each station. The menu is on your left wrist: next or previous station, time speed, stop or go, about this place.</p>
  <p><kbd>N</kbd> next station &middot; <kbd>P</kbd> previous &middot; <kbd>T</kbd> time speed &middot; <kbd>space</kbd> stop / go &middot; <kbd>I</kbd> about this place &middot; <kbd>L</kbd> labels &middot; <kbd>M</kbd> sound &middot; drag to look, <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk the aisle.</p>
  <p class="dim">The route, the cities and their buildings follow the archaeology as far as it goes; the countryside between is generated from what is known of each region. Click to begin.</p>
</div></div>
""" + TR[i1:]
(HERE / "train2500.html").write_text(TR.replace("__THREE__", three).replace("__SCENE__", (HERE / "train2500.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote train2500.html")

# Down the river: a canoe trip in VR down an endless, procedurally generated river
FL = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Down the river: a canoe trip</title>").replace("background:#c8d4d8", "background:#1a2420")
i0, i1 = FL.index('<div id="intro">'), FL.index('<button id="vr">')
FL = FL[:i0] + """<div id="intro"><div class="card">
  <h1>Down the river</h1>
  <p>You are in a canoe on a small river, and the river goes on forever. It winds the way real rivers do, picks up creeks and other rivers and grows
  into a big one, past oak and pine and bottomland forest, farms, limestone bluffs and cypress swamps; under country bridges, old steel truss bridges,
  railroad bridges and highway bridges; through small towns with a water tower and a grain elevator, and now and then a city. There are low dams to
  carry around, locks on the big river that lower you to the next pool, towboats pushing barges, islands, herons, fallen trees.</p>
  <p>You paddle. The canoe moves from the force of your blade in the water: pull on the right and the bow swings left, the way a real canoe does;
  J-strokes, sweeps and back-paddling all work. The current carries you whether you paddle or not, at real speed.</p>
  <p>In VR the paddle is in your hands: hold the controllers as you would a real paddle, one hand above the other, reach forward, dip the blade in
  beside the canoe and pull it back. Switch sides by raising the other hand to the top. No buttons. As the canoe turns, your view follows it in
  small steps with a blink (the most comfortable way; smooth turning is on the wrist menu). The wrist menu also skips ahead to the next town, bridge or dam.</p>
  <p><kbd>A</kbd> paddle left, <kbd>D</kbd> right, <kbd>W</kbd> both sides, <kbd>S</kbd> back-paddle, <kbd>Q</kbd>/<kbd>E</kbd> sweep, <kbd>shift</kbd> harder, drag to look, <kbd>P</kbd> portage.</p>
  <p class="dim">The river and everything on it are made up, generated as you go (add ?seed=2 for another river). Click to begin.</p>
</div></div>
""" + FL[i1:]
(HERE / "float.html").write_text(FL.replace("__THREE__", three).replace("__SCENE__", (HERE / "float.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote float.html")

# A karst spring in the room: mixed reality, with a flooded basin and underwater caves
KS = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>A spring in the floor: karst and underwater caves</title>").replace("background:#c8d4d8", "background:#10242a")
i0, i1 = KS.index('<div id="intro">'), KS.index('<button id="vr">')
KS = KS[:i0] + """<div id="intro"><div class="card">
  <h1>A spring in the floor</h1>
  <p>A spring opens in your floor: a rocky edge, and a few inches down, water so clear it hardly looks wet. Below the floor is a flooded limestone
  basin lit by beams of light from the opening, eelgrass and sunfish, and at the bottom the vent where the spring rises out of the rock. Beyond the vent
  is a cave: passages dissolved in the limestone, wider than they are tall, with white sand floors, scalloped walls, fossil sand dollars, a big room,
  a room of stalactites drowned when the sea rose after the ice age, blind cave crayfish, and a shaft dropping away into the dark.</p>
  <p>It is modelled on the springs of the Floridan aquifer: water at 72 °F all year, visibility often over 100 ft, Ocala Limestone about 35 to 40 million
  years old. Follow the cave divers' guideline; its arrows point the way out. The spring's flow pushes you back toward the vent.</p>
  <p>In mixed reality the spring opens in your own floor. Without passthrough it opens in a woodland clearing. Dive in from the wrist menu, then sweep your
  arms back to swim (no buttons); the right stick moves you up and down and snap-turns; your dive light is in your right hand.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk or swim, <kbd>R</kbd>/<kbd>F</kbd> up/down, drag to look, <kbd>Enter</kbd> dive in or back to the surface, <kbd>L</kbd> light.</p>
  <p class="dim">The spring and its caves are made up, but the rock, the water and what lives in it are real. Click to begin.</p>
</div></div>
""" + KS[i1:]
(HERE / "spring.html").write_text(KS.replace("__THREE__", three).replace("__SCENE__", (HERE / "spring.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote spring.html")

# A 12-inch desk globe in the living room, and every world out to Jupiter at the same scale (mixed reality)
GB = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>A 12-inch globe and the worlds out to Jupiter</title>").replace("background:#c8d4d8", "background:#202428")
i0, i1 = GB.index('<div id="intro">'), GB.index('<button id="vr">')
GB = GB[:i0] + """<div id="intro"><div class="card">
  <h1>A 12-inch globe, and everything out to Jupiter</h1>
  <p>A 12-inch desk globe sits on a desk in your living room, and every world out to Jupiter is beside it at the same scale, 1 : 41.8 million,
  down to Amalthea. Only the sizes are to scale: at this scale the distances would be kilometres, so they are all here in the room.</p>
  <p>On the desk: the globe, the Moon (8.3 cm), and a tray of the twelve biggest asteroids, from Ceres (2.3 cm) down to Psyche and Hektor (about half a
  centimetre). On a sideboard: Mercury (11.7 cm), Venus (29 cm) and Mars (16 cm). On the floor: Jupiter, 3.42 m across, rising through your ceiling,
  with Io, Europa, Ganymede and Callisto on a table in front of it, and Amalthea, 6 mm long, on its real orbit 4.3 m from Jupiter's centre.</p>
  <p>In mixed reality they are set out in your own room; squeeze the grip by any small world to pick it up and look closely, and let go to put it back.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk, drag to look, click a name in the list to go and see it, <kbd>L</kbd> labels, <kbd>P</kbd> spin speed.</p>
  <p class="dim">Maps: NASA, JPL, USGS (Cassini, Viking, MESSENGER, Voyager, Galileo); Io, Venus's clouds, Ganymede, Ceres and the asteroids are drawn. Click to begin.</p>
</div></div>
""" + GB[i1:]
_gt = "".join(f'const {k} = "{img(f)}";\n' for k, f in [("EARTH_JPG", "earth.jpg"), ("MOON_JPG", "moon.jpg"), ("JUPITER_JPG", "jupiter.jpg"), ("MARS_JPG", "mars.jpg"), ("MERCURY_JPG", "mercury.jpg"), ("EUROPA_JPG", "europa.jpg"), ("CALLISTO_JPG", "callisto.jpg")])
(HERE / "globe.html").write_text(GB.replace("__THREE__", three).replace("__SCENE__", _gt + (HERE / "globe.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote globe.html")

# Exotic pets loose in your living room, and a tiger on the floor (mixed reality)
PT = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Exotic pets in your living room</title>").replace("background:#c8d4d8", "background:#202428")
i0, i1 = PT.index('<div id="intro">'), PT.index('<button id="vr">')
PT = PT[:i0] + """<div id="intro"><div class="card">
  <h1>Exotic pets in your living room</h1>
  <p>Thirteen exotic animals share your living room, at real size. A Bengal tiger sprawls on the floor. A capybara, a fennec fox, a pygmy hedgehog,
  a sulcata tortoise and a ball python wander about. A blue-and-gold macaw sits on a perch, and a sugar glider glides between two posts.
  On a shelf are tanks with an axolotl, blue poison dart frogs and a redknee tarantula. A veiled chameleon and a bearded dragon each have a branch or a rock under a lamp.</p>
  <p>In mixed reality they are in your own room. Reach out and touch one to pet it. The wrist menu lets you hold out a treat, call the macaw to your hand,
  or set them all out in front of you.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk, drag to look, click a pet to pet it, <kbd>T</kbd> hold out a treat, <kbd>M</kbd> call the macaw, <kbd>N</kbd> name tags.</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + PT[i1:]
(HERE / "pets.html").write_text(PT.replace("__THREE__", three).replace("__SCENE__", (HERE / "pets.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote pets.html")

# Lambert Airport as a model on the living-room floor, with its traffic (mixed reality)
AR = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Lambert Airport on your living-room floor</title>").replace("background:#c8d4d8", "background:#202428")
i0, i1 = AR.index('<div id="intro">'), AR.index('<button id="vr">')
AR = AR[:i0] + """<div id="intro"><div class="card">
  <h1>Lambert Airport on your living-room floor</h1>
  <p>St. Louis Lambert International Airport as a model that fills your living room, at 1 : 1,200: the real layout of its four runways, every taxiway,
  the gates of Terminals 1 and 2, the control tower, the cargo ramp and Boeing's plant on the north side. The long runway, 12R/30L, is 2.8 m long.
  A Boeing 737 is about 3 cm.</p>
  <p>The aircraft move at their real speeds along the real taxiways. They land on one runway and taxi across the other to their gates. Others push back, taxi out,
  wait for the runway to be clear and take off. Most are 737s, Airbus A320s and regional jets. FedEx-style freighters use the cargo ramp. Now and then a fighter from Boeing's plant, an F-15EX, a Super Hornet or a T-7A, flies.</p>
  <p>In mixed reality the model is on your own floor: walk around it and kneel down to watch. The left-wrist menu changes the wind (which way the runways are used),
  how fast time runs, how busy it is and the size.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk, <kbd>Q</kbd><kbd>E</kbd> lower and raise your eyes, drag to look, click an aircraft to see what it is doing, <kbd>N</kbd> name tags, <kbd>T</kbd> time.</p>
  <p class="dim">Airport layout © OpenStreetMap contributors (ODbL). Aircraft colours are generic, not real airlines'. Click to begin.</p>
</div></div>
""" + AR[i1:]
(HERE / "airport.html").write_text(AR.replace("__THREE__", three).replace("__SCENE__", (HERE / "airport.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote airport.html")

# A 100-ft spiral staircase in your room: step in, the door shuts, climb to a lookout over farmland (mixed reality)
SS = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>A spiral staircase, 100 ft up</title>").replace("background:#c8d4d8", "background:#202428")
i0, i1 = SS.index('<div id="intro">'), SS.index('<button id="vr">')
SS = SS[:i0] + """<div id="intro"><div class="card">
  <h1>A spiral staircase, 100 ft up</h1>
  <p>A home spiral staircase, 5 ft across, stands in your room in its own round plastered shaft, with an ordinary white door. Step inside and the door shuts behind you.
  Then climb: 160 oak treads round a steel centre pole, 7½ inches each, 100 ft up, past a wall light every turn and casement windows that look out over your roof and then over the treetops.</p>
  <p>At the top a small lookout deck stands above your house roof, with farmland in every direction: corn and soybean fields, gravel roads a mile apart,
  red barns and grain bins, a creek lined with trees, a small town's grain elevator and water tower, and wind turbines on the horizon. From 100 ft the horizon is about 12 miles away.</p>
  <p>In mixed reality the staircase is in your own room (it needs a clear circle about 6 ft across). Once the door has shut, climb with the left stick (forward goes up) or by walking round the pole.
  Coming back down, the door opens when you're at the bottom again.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk (inside, W climbs and S goes down), <kbd>←</kbd><kbd>→</kbd> turn, drag to look.</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + SS[i1:]
(HERE / "stairs.html").write_text(SS.replace("__THREE__", three).replace("__SCENE__", (HERE / "stairs.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote stairs.html")

# Giants beyond the backyard, at their real size (mixed reality)
GI = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Giants beyond your backyard, at real size</title>").replace("background:#c8d4d8", "background:#202428")
i0, i1 = GI.index('<div id="intro">'), GI.index('<button id="vr">')
GI = GI[:i0] + """<div id="intro"><div class="card">
  <h1>Giants beyond your backyard</h1>
  <p>Stand on your back porch in mixed reality and see enormous things standing out past your yard at their real size: the Apollo Lunar Module and Command Module,
  a Boeing 747, the International Space Station, the Statue of Liberty, the tallest Douglas fir and the tallest coast redwood, Saturn V and Starship, the Washington Monument,
  Notre-Dame, the Colosseum, Cologne Cathedral, the Gateway Arch, the Great Pyramid, the Eiffel Tower, the Empire State Building, One World Trade Center, the Burj Khalifa,
  and the Hindenburg drifting over.</p>
  <p>Point your controller at a spot on the ground in your backyard and pull the trigger: the one you've picked stands right there, at its real size, and stays there however you move or look.
  Push the right stick forward or back to move it farther or closer; flick it left or right for the next one; or point and pull the trigger again to move the spot.
  The sun casts its shadow onto your real lawn, and a 1.75 m person stands at its foot for scale. Or show them all together, fanned out behind the spot.</p>
  <p>The headset can't hide them behind your real trees and houses, so they always show in front.</p>
  <p>Drag to look, click the ground to put it there, <kbd>↑</kbd><kbd>↓</kbd> farther and closer, <kbd>←</kbd><kbd>→</kbd> previous and next, <kbd>A</kbd> all together, scroll to zoom.</p>
  <p class="dim">Stone, granite, marble, glass and grass photo textures: ambientCG (CC0). Click to begin.</p>
</div></div>
""" + GI[i1:]
_cc = "const CC0 = {" + ", ".join(f'{k}: "{img("cc0_" + k + ".jpg")}"' for k in ["sandstone", "granite", "marble", "glass_white", "glass_dark", "grass", "concrete"]) + "};\n"
(HERE / "giants.html").write_text(GI.replace("__THREE__", three).replace("__SCENE__", _cc + (HERE / "giants.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote giants.html")

# Recent news at 10,000,000 times life size: the pole of a living E. coli as atomic force microscopy imaged it for the first time (Nature Communications, Nov 2026)
PO = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>The pole of a bacterium, 10 million times life size</title>").replace("background:#c8d4d8", "background:#0b0d10")
i0, i1 = PO.index('<div id="intro">'), PO.index('<button id="vr">')
PO = PO[:i0] + """<div id="intro"><div class="card">
  <h1>The pole of a bacterium, 10 million times life size</h1>
  <p><b>In the news (November 2026):</b> for the first time, the ends ("poles") of rod-shaped bacteria have been imaged at molecular resolution, by atomic
  force microscopy on living cells (Scheeder et al., <i>Nature Communications</i>, UCL). A resting E. coli's pole is smooth, covered with its network of porins;
  a fast-growing one's is irregular and folded, as if it had not finished remodelling since the cell divided. P. aeruginosa has no porin network at all.</p>
  <p>Here 1 nm is 1 cm. One E. coli is 9 m wide, so its pole rises out of your floor as a low hill filling the room. Its surface is the outer membrane:
  the real porin OmpF (from the Protein Data Bank), about a thousand trimers 9 cm across in a network 11 cm apart, with bare patches of LPS between.
  The microscope's tip, 5 cm across at its end, comes down through your ceiling and taps its way across, 100,000 times a second; its image builds on the
  board, line by line, from the very surface you are looking at. Time starts at 1/8 of real speed (a whole image takes 96 seconds of real time).</p>
  <p><b>Mixed reality</b> (Quest 3): fitted to your room. Left stick ← →: slower / faster; <b>A</b>: pause; <b>B</b>: labels; trigger: point at anything
  for what it is, or at the board's buttons (resting / growing cell, E. coli / P. aeruginosa).</p>
  <p>On a screen: drag to look round, wheel to move in, <kbd>[</kbd><kbd>]</kbd> slower / faster, <kbd>Space</kbd> pause, <kbd>L</kbd> labels, click anything for what it is.</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + PO[i1:]
(HERE / "poles.html").write_text(PO.replace("__THREE__", three).replace("__SCENE__", (HERE / "poles.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote poles.html")

# A station on the skin at ×10,000 beside a melanoma that grows from one cell, spreads, invades and metastasises, and is treated (mixed reality)
MLH = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Melanoma, from one cell, at ×10,000</title>").replace("background:#c8d4d8", "background:#0e0a0c")
i0, i1 = MLH.index('<div id="intro">'), MLH.index('<button id="vr">')
MLH = MLH[:i0] + """<div id="intro"><div class="card">
  <h1>Melanoma, from one cell, at ×10,000</h1>
  <p>You are standing on the skin of someone's upper back (the commonest place for melanoma in men, and hard to see for yourself), at ×10,000:
  a micrometre is a centimetre, a millimetre 10 m. Underfoot are the dead flattened plates of the surface, 30-40 cm across, overlapping like roof
  shingles; fine hairs 30 cm thick rise out of it like saplings. Your room is the base's module: out of its hatch a walkway on legs runs over the skin
  to the shaft head, and a glazed cab rides down the bore past the layers.</p>
  <p>The living epidermis is only 0.1 mm thick: here, a metre. So the cab reaches the basement membrane, where the pigment cells (melanocytes) sit,
  about a metre down. On day 0 ultraviolet light damages <b>one</b> of them, a metre from the shaft wall: a single change in its BRAF gene. Watch that
  one cell divide and its descendants spread along the bottom of the epidermis into a mole you could see, climb up between the cells above, break
  through the membrane into the dermis, and reach the lymph vessel 1 mm down that carries them to a lymph node. The cells are packed solid, as they
  really are. Time runs at about three days a second, faster or slower as you like.</p>
  <p>Then treat it: <b>surgery</b> (a scalpel blade 3.8 m thick here cuts an ellipse round it with the right margin for its thickness, the piece is
  lifted out for the pathologist, stitches close it) or <b>immunotherapy</b> (T cells, set free by the drug, hunt the melanoma cells down — and the few
  that have lost the signal those T cells know them by survive, which is how melanoma comes back). A drone overhead shows the mole from above
  with a scale in millimetres.</p>
  <p><b>Mixed reality</b> (Quest 3): your room is the module, its hatch in the wall you face; walk out along the walkway and ride the cab. Point at
  anything for what it is, or at the board's buttons. On a screen: drag to look, <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to walk,
  <kbd>E</kbd>/<kbd>Q</kbd> the cab, <kbd>[</kbd><kbd>]</kbd> slower / faster, <kbd>L</kbd> labels.</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + MLH[i1:]
# A penthouse on the top floor of a tower over a city that is made as you go, with a light lock out to the rest of the floor and a lift to the street
PH = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>A penthouse over the city</title>").replace("background:#c8d4d8", "background:#0a0c12")
i0, i1 = PH.index('<div id="intro">'), PH.index('<button id="vr">')
PH = PH[:i0] + """<div id="intro"><div class="card">
  <h1>A penthouse over the city</h1>
  <p>Your room is the penthouse on the top floor of a tower, 172.8 m over a city: 48 floors below you, and the streets going on in every
  direction as far as you can see. The city is made as you go and is the same city whenever you come back to it \u2014 blocks 80 m across,
  streets between them, a park here and there, most buildings 20\u201360 m and the odd tower of 80\u2013170 m.</p>
  <p>A <b>light lock</b> in your wall leads out to the rest of the floor: a shell with two openings and a drum inside it that makes a half turn,
  so your room and the floor outside are never open to each other at once. Beyond it a hall runs to the lift lobby. The <b>lift</b> takes you
  the whole 172.8 m down to the lobby, and you walk out of the front door into the street.</p>
  <p>The sun crosses the sky and the windows come on as it goes. <b>Mixed reality</b> (Quest 3): your own room becomes the penthouse, your own
  windows become its windows over the city; the wrist menu on your left controller calls the lift and sets the time of day. On a screen: drag to
  look, <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to walk, <kbd>Shift</kbd> to run, click anything for what it is.</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + PH[i1:]
(HERE / "penthouse.html").write_text(PH.replace("__THREE__", three).replace("__SCENE__", (HERE / "penthouse.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote penthouse.html")

(HERE / "melanoma.html").write_text(MLH.replace("__THREE__", three).replace("__SCENE__", (HERE / "melanoma.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote melanoma.html")

# A see-through car in your room: every system working, from the fuel pump and the four strokes to the gearbox, the differential and the brakes
CARP = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>The see-through car</title>").replace("background:#c8d4d8", "background:#1a1d22")
i0, i1 = CARP.index('<div id="intro">'), CARP.index('<button id="vr">')
CARP = CARP[:i0] + """<div id="intro"><div class="card">
  <h1>The see-through car</h1>
  <p>A rear-wheel-drive saloon with a 1.8-litre four-cylinder petrol engine and a five-speed manual gearbox, built entirely of glass so you
  can see every part working: the pistons and the four strokes (firing order 1-3-4-2), the camshafts opening the valves, the spark plugs,
  the fuel injectors, the air coming in and the exhaust going out through the catalytic converter, the coolant and oil going round, the
  starter, the alternator and the battery, the clutch, every gear in the gearbox, the driveshaft, the differential, the brakes and the steering.
  Its rear wheels sit on a rolling road, so you can drive it without it going anywhere.</p>
  <p><b>Mixed reality</b> (Quest 3): the car stands in your room, full size, or at table size. A panel on your left wrist starts it, changes gear,
  slows time and shows or hides each system. Point with your right hand at any part to name it; pull the trigger to read about it.
  Right stick: throttle and brake &nbsp;&middot;&nbsp; left grip: clutch &nbsp;&middot;&nbsp; <b>A</b>/<b>B</b> gear up/down &nbsp;&middot;&nbsp; <b>X</b> start &nbsp;&middot;&nbsp; <b>Y</b> drive for me.</p>
  <p>On a screen: drag to turn round the car, scroll to come closer, right-drag to move. <kbd>E</kbd> start &nbsp;&middot;&nbsp; <kbd>W</kbd> throttle &nbsp;&middot;&nbsp;
  <kbd>S</kbd> brake &nbsp;&middot;&nbsp; <kbd>C</kbd> clutch &nbsp;&middot;&nbsp; <kbd>1</kbd>&ndash;<kbd>5</kbd> <kbd>R</kbd> <kbd>N</kbd> gears &nbsp;&middot;&nbsp;
  <kbd>[</kbd> <kbd>]</kbd> slower/faster time &nbsp;&middot;&nbsp; <kbd>P</kbd> pause &nbsp;&middot;&nbsp; <kbd>L</kbd> labels &nbsp;&middot;&nbsp; <kbd>D</kbd> drive for me.
  It starts at a fifth of real time: at idle the crankshaft turns 14 times a second, too fast to follow.</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + CARP[i1:]
(HERE / "car.html").write_text(CARP.replace("__THREE__", three).replace("__SCENE__", (HERE / "car.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote car.html")

# The new I-270 Mississippi River bridges, from planning to the finished twin bridges (VR, free exploration)
I270 = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Building the new I-270 Mississippi River bridges</title>").replace("background:#c8d4d8", "background:#1a2028").replace("#intro.gone{", "#intro{overflow-y:auto;align-items:flex-start;padding:16px 0;box-sizing:border-box} #intro .card{margin:auto} #intro.gone{", 1)
i0, i1 = I270.index('<div id="intro">'), I270.index('<button id="vr">')
I270 = I270[:i0] + """<div id="intro"><div class="card">
  <h1>Building the new I-270 Mississippi River bridges</h1>
  <p>The new "Chain of Rocks" bridges that carry I-270 across the Mississippi between St. Louis County and Madison County, Illinois: two steel
  girder bridges, each 5,456 feet long on 25 piers, built 2022 to 2026 in place of the 1966 bridge. Here at full size, from the first studies
  in 2015 to the finished bridges in 2027.</p>
  <p>Go anywhere: walk the banks and Chouteau Island, go out on the river among the barges, stand at a pier's foot, walk the new deck, or fly.
  Set the date to any day: watch the planning (the five alignments studied in 2016, the chosen design, the soil borings, the navigation
  openings), then the drilled shafts going down to the limestone, the piers rising, the girders lifted in, the deck poured, the traffic switched,
  the old bridge cut up and carried away, the second bridge built on its line. Point at anything and click (or pull the trigger) to read what it
  is and how it was done.</p>
  <p>Or follow it step by step. <b>How it was planned</b>: twenty-one steps from 2015 to the bids of 2022, each at the place where it
  happened. A map room shows who planned it and where: IDOT, MoDOT, the Federal Highway Administration, the designers, the Coast Guard, the
  Army Corps, the scientists, the public, with their offices on a map of the region and the Coast Guard's own letter. You can stand among
  the 2016 field surveys on Chouteau Island, and in the meeting rooms: the public meetings, with their display boards' words, and the
  design charrette, rebuilt from its one photograph. Then the river: its floods from the 10-year to the 500-year flood, on a cross-section
  through the bridge line. The 67 borings sit at the positions in their logs: a drill barge at the low water of October 2020, another at the
  high water of 2021, and a rig on the old bridge's deck. Then the rock, the scour, the Coast Guard's clearances, the spans, girders, piers,
  loads, and the plans, permits and bids. <b>How it is built</b>: fifteen steps, each shown happening close up at one pier and one span:
  the template, the casing, drilling into the rock, the cage, the underwater concrete, the transfer beam, columns and cap, lifting the
  girders, cross frames, the deck in the plans' pour order, the traffic switch, the old bridge coming down. People are stand-in figures.
  A speed slider sets how fast the dates run (from a day to a year a second) or how fast a step's animation plays; the top left
  lists what work is going on, on the date shown.</p>
  <p><b>Screen:</b> drag to look, <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk, <kbd>Shift</kbd> faster, <kbd>F</kbd> fly (<kbd>E</kbd>/<kbd>Q</kbd> up and down),
  <kbd>Space</kbd> play the dates (or pause a step), <kbd>,</kbd> <kbd>.</kbd> a week back or on (in a step: the step before or after), <kbd>X</kbd> see through the river, click a thing to read about it.<br>
  <b>Quest:</b> left stick walk (grip: faster), right stick turn and (flying) up and down, <b>X</b> play, <b>Y</b> fly, <b>A</b>/<b>B</b> a month on or back (in a step: next or back); the panel on your left wrist does the rest.</p>
  <p class="dim">Built from IDOT contract 76J90's bid plans (875 sheets, 2022), the Phase I Project Report (2018), the geotechnical reports, the
  special provisions and 404 permit, the IDOT/MoDOT TEAM presentation (2023) and the project's announcements. Dimensions are the plans'; the
  milestone dates are the record's; the order of work between them is inferred and every card says so. Click to begin.</p>
</div></div>
""" + I270[i1:]
I270_JS = (addon("BufferGeometryUtils.js", ["mergeGeometries"]) + "".join((HERE / "i270_data" / f).read_text(encoding="utf-8") for f in ("bridge_data.js", "region_map.js", "borings.js"))
    + 'const USCG_LETTER_JPG = "' + data_url(HERE / "i270_data" / "uscg_letter_2020.jpg", "image/jpeg") + '";\n'
    + "".join((HERE / f).read_text(encoding="utf-8") for f in ("i270.js", "i270_steps.js", "i270_plan.js", "i270_loop.js")))
(HERE / "i270.html").write_text(I270.replace("__THREE__", three).replace("__SCENE__", I270_JS), encoding="utf-8")
print("  wrote i270.html")

# The life of the Sun in your backyard, at the scale where the Earth is a 12-inch globe (mixed reality)
SUNP = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>The life of the Sun, in your backyard</title>").replace("background:#c8d4d8", "background:#101420")
i0, i1 = SUNP.index('<div id="intro">'), SUNP.index('<button id="vr">')
SUNP = SUNP[:i0] + """<div id="intro"><div class="card">
  <h1>The life of the Sun, in your backyard</h1>
  <p>Make the Earth a 12-inch desktop globe, and the Sun is 33 m (109 ft) across, and the Earth's orbit is 3.6 km (2.2 miles) away. In mixed reality
  the Sun stands in your backyard at that size, its centre 60 m (200 ft) out, with a wedge cut out of it facing you so you can see inside: the core
  where hydrogen fuses, the radiative zone, the boiling convective zone. The 12-inch globe stands beside you. The scale never changes, and the Sun never moves: it is born, lives and dies in that one place.</p>
  <p>Then watch its whole life: a cloud of gas collapsing and heating up; the newborn Sun shrinking until fusion starts; ten billion years on the
  main sequence; the swelling into a red giant, 170 times its size, its surface nearly 3 km out from its centre (you will be standing inside it); the helium flash;
  the thermal pulses that blow its outer layers away; and the bare core, a white dwarf no bigger than the globe, cooling for ever.</p>
  <p>Graphs beside you show why each stage happens: brightness and colour (the H&ndash;R diagram); the core's density and temperature, against the
  temperatures each kind of fusion needs and the line where the core turns degenerate; and white dwarfs' mass against size, with the
  Chandrasekhar limit, which is why the Sun stays a white dwarf.</p>
  <p><b>Quest 3:</b> the panel on your left wrist runs it; point with your right controller and pull the trigger. <b>A</b> play / pause, <b>B</b> faster,
  right stick left&ndash;right: back and forward in time, <b>X</b>/<b>Y</b>: back / on a stage. &ldquo;Move the Sun&rdquo; and point at your lawn to put it elsewhere.</p>
  <p>On a screen: <kbd>Space</kbd> play, <kbd>1</kbd>&ndash;<kbd>8</kbd> jump to a stage, <kbd>&larr;</kbd> <kbd>&rarr;</kbd> time, <kbd>C</kbd> cutaway, <kbd>G</kbd> graphs, drag to look, scroll to zoom.</p>
  <p class="dim">The star's size, brightness, colour, mass and core come from the MIST stellar-evolution models (v1.2, 1 solar mass; Choi et al. 2016,
  computed with MESA). The layers inside follow the standard solar model for today and are approximate for later stages; the cloud's collapse,
  the planetary nebula and the white dwarf's last cooling are illustrations. The young and middle-aged Sun's surface is shown warmer, as through a solar filter (to the eye it is white). Earth texture: NASA Blue Marble. Click to begin.</p>
</div></div>
""" + SUNP[i1:]
SUNP = SUNP.replace("__SCENE__", 'const EARTH_JPG = "__EARTH__";\n__SCENE__')
(HERE / "sun.html").write_text(SUNP.replace("__THREE__", three).replace("__EARTH__", img("earth.jpg")).replace("__SCENE__", (HERE / "sun_data" / "sun_track.js").read_text(encoding="utf-8") + (HERE / "sun.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote sun.html")

# A Starship launch from your back porch at full size: liftoff, the booster's return and catch, the ship's return and catch (mixed reality)
LP = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Starship from your back porch</title>").replace("background:#c8d4d8", "background:#202428")
i0, i1 = LP.index('<div id="intro">'), LP.index('<button id="vr">')
LP = LP[:i0] + """<div id="intro"><div class="card">
  <h1>Starship from your back porch</h1>
  <p>Stand on your back porch in mixed reality: about 100 ft (30 m) out in your backyard stands Starbase's launch site at its real size: the orbital launch mount,
  the 146 m tower with its two catch arms (the "chopsticks"), and Starship on Super Heavy, 123 m tall and 9 m across, frosted with super-cold propellant and venting.</p>
  <p>Count down from T&minus;1:00 and watch the whole flight: the deluge and the steam, ignition of all 33 engines, liftoff, Max Q, engine cutoff and hot staging
  65 km up, the boostback. Then the booster falls back from 100 km and its sonic booms reach you. It lights its engines 4 km up and is caught by the tower's arms.
  Then skip ahead to the ship's return from orbit: a glowing streak low in the sky behind you, the belly flop, the flip 600 m up, and its catch.</p>
  <p>The flight is worked out from Starship's real flights (the first booster catch, Flight 5, October 2024): the timings, heights and speeds.
  Sound is heard when it would reach you, a few seconds late from kilometres away. A tracking camera (a long lens from where you stand) keeps the rocket in view when it is a speck.</p>
  <p><b>Quest 3:</b> the panel on your left wrist runs everything; point with your right controller and pull the trigger. <b>A</b> launch / pause, <b>B</b> faster,
  <b>X</b> tracking camera, <b>Y</b> skip to the next part, right stick forward/back: move the pad farther/closer, or "Move the pad" and point at your lawn.</p>
  <p>On a screen: <kbd>Space</kbd> launch / pause, <kbd>[</kbd> <kbd>]</kbd> speed, <kbd>1</kbd>&ndash;<kbd>5</kbd> skip, <kbd>F</kbd> follow the rocket, <kbd>T</kbd> tracking camera,
  drag to look, scroll to zoom like binoculars.</p>
  <p><b>If your yard slopes</b>, lower the pad (Pad ground &#9660; on the wrist, or the left stick) until the feet of the legs and tower meet your real ground:
  the ground between you and the pad is then a gentle slope that hides whatever is below it, and takes the shadows.</p>
  <p><b>On a Quest, tap to begin and it opens in mixed reality</b>: no sky or lawn is drawn, only the launch site, over your real backyard and real sky.
  (The flat page and the "VR instead" button show a pretend porch, lawn and sky.)</p>
  <p class="dim">Grass and concrete photo textures: ambientCG (CC0). Click to begin.</p>
</div></div>
""" + LP[i1:]
_cc4 = "const CC0 = {" + ", ".join(f'{k}: "{img("cc0_" + k + ".jpg")}"' for k in ["grass", "concrete"]) + "};\n"
(HERE / "launch.html").write_text(LP.replace("__THREE__", three).replace("__SCENE__", _cc4 + (HERE / "launch.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote launch.html")

# Terqa, capital of the kingdom of Hana, about 1700 BC: Area C (temple of Ninkarrak, house of Puzurum) as excavated, the rest reconstructed
TQ = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Terqa, land of Hana, about 1700 BC</title>").replace("background:#c8d4d8", "background:#d8ccb4").replace("#intro.gone{", "#intro{overflow-y:auto;align-items:flex-start;padding:16px 0;box-sizing:border-box} #intro .card{margin:auto} #intro.gone{", 1)
i0, i1 = TQ.index('<div id="intro">'), TQ.index('<button id="vr">')
TQ = TQ[:i0] + """<div id="intro"><div class="card">
  <h1>Terqa, about 1700 BC</h1>
  <p>Terqa (today Tell Ashara, in Syria), city of the god Dagan and capital of the kingdom of Hana (Khana) on the Middle Euphrates,
  on a spring morning in the reign of King Kashtiliashu, about 1700 BC (middle chronology; some 60 years later on the low chronology).</p>
  <p>At its heart is Area C as the excavators found it: the temple of the healing goddess Ninkarrak and, across an alley, the house of
  Puzurum, a man who bought houses and land. Their walls, rooms and doorways are traced wall for wall from the excavators' plan of this
  phase, and the finds lie where they were found: the facade of half-round columns, the courtyard hearth and benches, the altar with its
  bronze dog and the hoard of 6,737 beads, the practice tablets of pupil scribes, Puzurum's storeroom of broken contracts in their clay
  envelopes, his pantry of 76 pale Khana pots, and the jar of cloves from the Moluccas. Around it, the triple city wall at its measured
  widths, with its moat and stone sally port.</p>
  <p>What has not survived is reconstructed and says so: the half of Puzurum's house the river destroyed, the plaza's extent and the
  building across it, the walls' height, the gate, the rest of the town (its plan is unknown), and the river's course then. Look at
  anything and press <b>E</b> (or point and pull the trigger) for what it is, how it is known, and the source.</p>
  <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk &nbsp;&middot;&nbsp; drag to look &nbsp;&middot;&nbsp; shift run &nbsp;&middot;&nbsp; <kbd>E</kbd> read &nbsp;&middot;&nbsp; <kbd>1</kbd>&ndash;<kbd>9</kbd> places &nbsp;&middot;&nbsp; <kbd>M</kbd> sound &nbsp;&middot;&nbsp; <kbd>P</kbd> pointer<br>
  Quest: left stick walk (grip to run), right stick turn, point and pull the trigger to read, <b>B</b> next place; the panel on your left wrist mutes the sound or the mic.
  Indoors you carry an oil lamp: the rooms had no windows.</p>
  <p class="dim">After G. Buccellati, Terqa: An Introduction to the Site (1983); G. Buccellati and M. Kelly-Buccellati, Terqa: The First Eight Seasons (1983);
  R. Liggett, Ancient Terqa and its Temple of Ninkarrak (1982); O. Rouault, L'Archive de Puzurum (Terqa Final Reports 1, 1984), Fig. 1; dress after the
  Mari wall paintings. Click to begin.</p>
</div></div>
""" + TQ[i1:]
TQ = TQ.replace('<script type="module">', "<script>" + (HERE / "peerjs.min.js").read_text(encoding="utf-8").replace("//# sourceMappingURL=peerjs.min.js.map", "") + "</script>\n<script type=\"module\">", 1)   # PeerJS (MIT), for exploring together
TQ_PARTS = ["p1_core_people.js", "areaC.js", "p2_kits.js", "p3_city.js", "p3c_town.js", "p4_animals_planting.js", "p3b_finds.js", "p5_people.js", "p5b_info.js", "p6_sound.js", "p7_net.js", "p8_controls.js"]
(HERE / "terqa.js").write_text("".join((HERE / "terqa_src" / f).read_text(encoding="utf-8") for f in TQ_PARTS), encoding="utf-8")
_tq_snd, _tq_card = sound_js({"sparrow", "crow", "hoopoe", "swift", "warbler", "francolin", "heron", "egret", "kingfisher", "beeeater", "frog", "sheep", "goat", "dog", "donkey", "palms", "lapping"})
TQ = TQ.replace("Mari wall paintings. Click to begin.</p>", "Mari wall paintings. Click to begin.</p>" + _tq_card, 1)
(HERE / "terqa.html").write_text(TQ.replace("__THREE__", three).replace("__SCENE__", _tq_snd + (HERE / "terqa.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote terqa.html")

# ---------- under the Chain of Rocks, in a submarine ----------
COR = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Under the Mississippi at the Chain of Rocks</title>").replace("background:#c8d4d8", "background:#1a1610").replace("#intro.gone{", "#intro{overflow-y:auto;align-items:flex-start;padding:16px 0;box-sizing:border-box} #intro .card{margin:auto} #intro.gone{", 1)
i0, i1 = COR.index('<div id="intro">'), COR.index('<button id="vr">')
COR = COR[:i0] + """<div id="intro"><div class="card">
  <h1>Under the Mississippi at the Chain of Rocks</h1>
  <p>In a small submarine, under the river at St. Louis: the Chain of Rocks, the low-water dam, the piers of the bridges and the water
  intakes, the riverbed, and the fish that live there. The water is as muddy as it really is in the month you choose: you see by the sub's
  lamps and its sonar. Switch the water clear (and the panel says so) to see the shape of things.</p>
  <p><b>Screen:</b> <kbd>W</kbd>/<kbd>S</kbd> forward and back, <kbd>A</kbd>/<kbd>D</kbd> turn, <kbd>R</kbd>/<kbd>F</kbd> up and down, drag to look,
  <kbd>Shift</kbd> fast (six times a real sub's speed), <kbd>1</kbd>-<kbd>6</kbd> go to a landmark, <kbd>L</kbd> lamps, <kbd>C</kbd> clear water, <kbd>H</kbd> hold against the current, <kbd>,</kbd> <kbd>.</kbd> month.<br>
  <b>Quest:</b> left stick forward and turn (left grip: fast), right stick up and sideways; right grip: next landmark; <b>A</b> lamps, <b>B</b> clear water, <b>X</b> hold, <b>Y</b> month.
  Fish you can see are labelled with their species and length.</p>
  <p class="dim">Built from: USACE St. Louis District hydrographic surveys 2013-2026 (riverbed); USGS 3DEP lidar (banks); the I-270 plans and
  boring logs (IDOT contract 76J90); WES Technical Memorandum 104-1 (1939) and USACE fact sheets (the rock, the dam, Homer Dike); USGS LTRM
  fish and water-quality monitoring and the St. Louis gauge (which fish, how muddy, how warm, river levels); INHS and USGS NAS records (zebra
  mussels, black carp, round goby); public-domain photographs (the towers, the old bridge). What is estimated or illustrative is labelled
  where it appears. Click to begin.</p>
  __COR_CREDITS__
</div></div>
""" + COR[i1:]
import json as _json
_models = {p.stem: data_url(p, "model/gltf-binary") for p in sorted((HERE / "cor_data" / "models").glob("*.glb"))}
COR_JS = (gltf_addons() + (HERE / "i270_data" / "bridge_data.js").read_text(encoding="utf-8") + (HERE / "cor_data" / "bed.js").read_text(encoding="utf-8")
    + "const COR_AXES = " + (HERE / "cor_data" / "src" / "model_axes.json").read_text(encoding="utf-8") + ";\n"
    + "const COR_MODELS = " + _json.dumps(_models) + ";\n"
    + "const COR_SOUNDS = " + _json.dumps({p.stem: data_url(p, "audio/mp4") for p in sorted((HERE / "cor_data" / "sounds").glob("*.m4a"))}) + ";\n"
    + "".join((HERE / f).read_text(encoding="utf-8") for f in ("cor.js", "cor_world.js", "cor_loop.js")))
_cred = _json.loads((HERE / "cor_data" / "models" / "CREDITS.json").read_text(encoding="utf-8"))
import html as _html
_rows = "".join('<li>%s: <a href="%s" target="_blank" rel="noopener">%s</a> by %s, %s</li>' % (_html.escape(c["name"].replace("_", " ")), _html.escape(c["url"]), _html.escape(c["title"]), _html.escape(c["author"]), _html.escape(c["licence"])) for c in _cred)
COR_CREDITS = ('<details class="dim" onclick="event.stopPropagation()" style="margin-top:8px"><summary>3D models: credits and licences</summary><p>Simplified for VR (fewer triangles, textures re-baked and resized); '
  'no other changes. Stand-ins for species without a model are recoloured, as their cards say.</p><ul style="font-size:12px;line-height:1.45">' + _rows + '</ul></details>')
_snd = _json.loads((HERE / "cor_data" / "sounds" / "credits.json").read_text(encoding="utf-8"))
COR_CREDITS += ('<details class="dim" onclick="event.stopPropagation()" style="margin-top:4px"><summary>Sounds: credits and licences</summary><p>Real recordings, cut to loops and levelled; none of them was made at the Chain of Rocks.</p><ul style="font-size:12px;line-height:1.45">'
  + "".join('<li>%s: <a href="%s" target="_blank" rel="noopener">%s</a> by %s, %s</li>' % (_html.escape(c["use"]), _html.escape(c["url"]), _html.escape(c["title"]), _html.escape(c["author"]), _html.escape(c["licence"])) for c in _snd) + '</ul></details>')
(HERE / "cor.html").write_text(COR.replace("__COR_CREDITS__", COR_CREDITS).replace("__THREE__", three).replace("__SCENE__", COR_JS), encoding="utf-8")
print("  wrote cor.html")

# ---------- how the mRNA vaccine works, at 10,000,000x, in your room ----------
VAX = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Inside a cell: how the mRNA COVID vaccine works</title>").replace("background:#c8d4d8", "background:#1c1612").replace("#intro.gone{", "#intro{overflow-y:auto;align-items:flex-start;padding:16px 0;box-sizing:border-box} #intro .card{margin:auto} #intro.gone{", 1)
i0, i1 = VAX.index('<div id="intro">'), VAX.index('<button id="vr">')
_vm = {p.stem: _json.loads(p.read_text(encoding="utf-8")) for p in sorted((HERE / "vaccine_data" / "models").glob("*.json"))}
_vrows = "".join('<li>%s: %s%s, %s</li>' % (_html.escape(k.replace("_", " ")), _html.escape(str(v.get("pdb_id") or v.get("source", ""))), (" (" + _html.escape(str(v.get("title", ""))[:90]) + ")") if v.get("title") else "", _html.escape(str(v.get("licence", "")))) for k, v in _vm.items())
VAX = VAX[:i0] + """<div id="intro"><div class="card">
  <h1>Inside a cell: how the mRNA COVID vaccine works</h1>
  <p>At 10 million times life size a nanometre is a centimetre, and your room becomes a slab of a cell about 440 by 400 by 260 nanometres:
  a fibroblast in the muscle where the vaccine (Pfizer-BioNTech's BNT162b2, as first authorised) was injected. The cell's outer membrane stands
  across your room, 4 cm thick; your floor is its rough ER, with ribosomes the size of footballs. In ten chapters a lipid nanoparticle the
  size of a beach ball reaches the cell and is swallowed, its mRNA (25 metres of strand at this scale, folded into a tangle 20 cm across) gets
  out of the endosome, ribosomes read it on the ER at their real speed, and spike proteins 20 cm tall come out on the far side of the membrane;
  pieces of spike are shown to the immune system; the mRNA is broken down within days, and never goes near the nucleus.</p>
  <p>Every molecule is drawn from its atomic structure. Every number comes from published measurements, and what is unknown or estimated
  says so: which cells in a human arm make the protein, how much mRNA escapes the endosome, how many spikes a cell makes.</p>
  <p><b>Screen:</b> drag to look, <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to walk, click a molecule to read about it, <kbd>,</kbd> <kbd>.</kbd> chapters, <kbd>Space</kbd> pause.
  <b>Quest:</b> mixed reality puts the cell in your room in front of you (walk about in it); the panel on your left wrist runs the chapters, the speed
  and the crowd; point and pull the trigger at a molecule to read about it.</p>
  <details class="dim" onclick="event.stopPropagation()"><summary>Molecular structures: sources and licences</summary><ul style="font-size:12px;line-height:1.45">""" + _vrows + """</ul>
  <p>Protein Data Bank entries are CC0; please credit the depositors. Meshes made for this page from the atomic coordinates.</p></details>
  <p class="dim">Click to begin.</p>
</div></div>
""" + VAX[i1:]
VAX_JS = (gltf_addons() + "const VAX_MODELS = " + _json.dumps({p.stem: data_url(p, "model/gltf-binary") for p in sorted((HERE / "vaccine_data" / "models").glob("*.glb"))}) + ";\n" + (HERE / "vaccine.js").read_text(encoding="utf-8"))
(HERE / "vaccine.html").write_text(VAX.replace("__THREE__", three).replace("__SCENE__", VAX_JS), encoding="utf-8")
print("  wrote vaccine.html")

# ---------- the Bronze Age world: the first villager (southern Britain, c. 900 BC) ----------
BRZ = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>Bronze Age Britain, c. 900 BC: the first villager</title>").replace("background:#c8d4d8", "background:#c7d0d4")
i0, i1 = BRZ.index('<div id="intro">'), BRZ.index('<button id="vr">')
BRZ = BRZ[:i0] + """<div id="intro"><div class="card">
  <h1>Bronze Age Britain, c. 900 BC: the first villager</h1>
  <p>The first person made for the Bronze Age world: a working woman of the fen edge in eastern England about 900 BC. Her clothes are
  unbleached linen like the cloth found at Must Farm in the Cambridgeshire fens, a village built about 850 BC that burned and sank into a
  river, preserving its cloth. What is not known is marked as not known: no garment of this date survives in Britain, so the shapes of her
  clothes, her shoes and her hair are guesses, and nobody knows her skin or hair colour.</p>
  <p>She walks and stands with motion captured from real people. <b>Screen:</b> drag to look round her, scroll to come closer, and pick an item
  on the left to see it close up. <b>Quest:</b> Enter VR and she walks round you.</p>
  <p class="dim">Body: MakeHuman (CC0). Motion: Carnegie Mellon University Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), BVH conversion by
  B. Hahne (cgspeed). Clothes made for this page.</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + BRZ[i1:]
BRZ_JS = gltf_addons() + "const BRZ_MODELS = " + _json.dumps({p.stem: data_url(p, "model/gltf-binary") for p in sorted((HERE / "bronze_data" / "models").glob("villager_f1.glb"))}) + ";\n" + (HERE / "bronze_villager.js").read_text(encoding="utf-8")
(HERE / "bronze_villager.html").write_text(BRZ.replace("__THREE__", three).replace("__SCENE__", BRZ_JS), encoding="utf-8")
print("  wrote bronze_villager.html")

# ---------- Bronze Age Britain, c. 900 BC: the Flag Fen basin (the first region of the Bronze Age world) ----------
FEN = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>The Fens, 900 BC: Flag Fen and the fen edge</title>").replace("background:#c8d4d8", "background:#c4ccd0").replace("#intro.gone{", "#intro{overflow-y:auto;align-items:flex-start;padding:16px 0;box-sizing:border-box} #intro .card{margin:auto} #intro.gone{", 1)
i0, i1 = FEN.index('<div id="intro">'), FEN.index('<button id="vr">')
_fs = _json.loads((HERE / "bronze_data" / "sounds" / "credits.json").read_text(encoding="utf-8"))
_fsrows = "".join('<li>%s: %s, <a href="%s" target="_blank" rel="noopener">source</a>, %s</li>' % (_html.escape(c.get("title", c["clip"])[:80]), _html.escape(c.get("author", "")), _html.escape(c.get("url", "")), _html.escape(c.get("licence", ""))) for c in _fs)
_acr = HERE / "bronze_data" / "models" / "CREDITS.json"
_amrows = "".join('<li>%s: %s, <a href="%s" target="_blank" rel="noopener">source</a>, %s%s</li>' % (_html.escape(c.get("name", "")), _html.escape(c.get("author", "")), _html.escape(c.get("url", "")), _html.escape(c.get("licence", "")), (", " + _html.escape(c.get("changes", ""))) if c.get("changes") else "") for c in (_json.loads(_acr.read_text(encoding="utf-8")) if _acr.exists() else []))
FEN = FEN[:i0] + """<div id="intro"><div class="card">
  <h1>The Fens, 900 BC: Flag Fen and the fen edge</h1>
  <p>A 20 km square of real ground on the western edge of the Fens, east of where Peterborough is now, as it may have been on a summer day
  about 900 BC. The drained farmland of today is back under reed fen and meres, with islands of dry ground (Eye, Thorney, Whittlesey).
  Across the fen runs the Flag Fen post alignment, five rows of posts about a kilometre long, in its last years of use, with bronze laid
  in the water beside it. On the fen edge people farm, weave, grind grain and fetch water round their roundhouses, near the river channel
  where the Must Farm houses will be built about 50 years later.</p>
  <p>Point at anything to read what is known about it. Each note says whether it is <b>found from this time</b>, <b>inferred</b>,
  <b>placed by the generator</b> (where farms, fields and woods are is generated, not known) or <b>not known, so invented</b>.</p>
  <p><b>Screen:</b> drag to look, <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to walk, <kbd>Shift</kbd> to run, <kbd>F</kbd> fast travel (fly; <kbd>Q</kbd>/<kbd>E</kbd> lower and higher),
  <kbd>1</kbd>-<kbd>7</kbd> jump to places, click the map to go there, click a thing to read about it. Walk into deep water and you are in a logboat.
  <b>Quest:</b> left stick walks, right stick turns, hold the right grip to go fast; the panel on your left wrist has the places, fast travel and the time of day.</p>
  <details class="dim" onclick="event.stopPropagation()"><summary>Sources, credits and licences</summary><ul style="font-size:12px;line-height:1.45">
  <li>Ground: OS Terrain 50. Contains OS data &copy; Crown copyright and database right 2026 (Open Government Licence v3). Edited for 900 BC: the drained peat raised back to a wet fen surface at about +1 m OD (an estimate), modern pits filled, the river laid along the lowest ground through the Must Farm channel (approximate).</li>
  <li>Evidence: Knight, Ballantyne, Brudenell, Cooper, Gibson and Robinson Zeki 2024, <i>Must Farm pile-dwelling settlement</i>, vol. 1 (McDonald Institute, open access, doi:10.17863/CAM.106697); Flag Fen (F. Pryor and others); Bradley Fen and King's Dyke (Knight and Brudenell 2020).</li>
  <li>People: MakeHuman bodies (CC0); motion capture from the Carnegie Mellon University Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), BVH conversion by B. Hahne (cgspeed).</li>
  """ + _amrows + """</ul>
  <p style="font-size:12px">Sound recordings (real recordings, cut and levelled; today's birds of the region stand in for those of the time):</p><ul style="font-size:12px;line-height:1.45">""" + _fsrows + """</ul></details>
  <p class="dim">Click to begin.</p>
</div></div>
""" + FEN[i1:]
FEN_JS = (gltf_addons() + (HERE / "bronze_data" / "fens_data.js").read_text(encoding="utf-8")
    + "const BRZ_MODELS = " + _json.dumps({p.stem: data_url(p, "model/gltf-binary") for p in sorted((HERE / "bronze_data" / "models").glob("*.glb"))}) + ";\n"
    + "const BRZ_SOUNDS = " + _json.dumps({p.stem: data_url(p, "audio/mp4") for p in sorted((HERE / "bronze_data" / "sounds").glob("*.m4a"))}) + ";\n"
    + "\n".join((HERE / f).read_text(encoding="utf-8") for f in ("fens.js", "fens_village.js", "fens_loop.js")))
(HERE / "fens.html").write_text(FEN.replace("__THREE__", three).replace("__SCENE__", FEN_JS), encoding="utf-8")
print("  wrote fens.html")


# One drilled shaft of the new I-270 Mississippi River bridge, built under your room in mixed reality (shaft.js)
SHP = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>A drilled shaft under your room: the new Chain of Rocks Bridge</title>").replace("background:#c8d4d8", "background:#1c2328")
i0, i1 = SHP.index('<div id="intro">'), SHP.index('<button id="vr">')
SHP = SHP[:i0] + """<div id="intro"><div class="card">
  <h1>A drilled shaft under your room</h1>
  <p>Your floor becomes the surface of the Mississippi at pier 13 of the new I-270 bridge (the new Chain of Rocks Bridge). Under it, cut away to the shape of your room:
  49 ft of river, 16 ft of sand, and the limestone. At real size, watch one of the pier's three foundations built: the 9-ft steel casing set and turned down through the
  riverbed to the rock, the sand dug out of it, the socket drilled 25 ft 6 in into the limestone, the bottom cleaned, the reinforcing cage lowered in, and concrete poured
  from the bottom up through the water until the shaft is finished.</p>
  <p>Built from the contract's plans and special provisions (IDOT contract 76J90), the geotechnical report's boring at this pier, and the permit application. The panel says
  where the record is silent: the makes of the machines and how long each step took here are typical, not recorded.</p>
  <p><b>Quest 3: tap to begin in mixed reality.</b> It reads your room from Space Setup (or your Guardian boundary). The panel on your left wrist runs it; point with the right
  controller and pull the trigger. <b>A</b> play / pause, <b>B</b> next step, <b>X</b> clear or real (murky) water, <b>Y</b> back a step. Look down into the river.</p>
  <p>On a screen: drag to look round, scroll to zoom, the arrow keys go up and down the shaft and step through; <kbd>Space</kbd> play / pause.</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + SHP[i1:]
(HERE / "shaft.html").write_text(SHP.replace("__THREE__", three).replace("__SCENE__", (HERE / "shaft.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote shaft.html")


# DEEPSEA CHALLENGER in a pool in your room; step into its hatch and dive the Challenger Deep (deepsea.js; evidence in deepsea_data/DOSSIER.md)
DSP = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>DEEPSEA CHALLENGER: dive the Challenger Deep from your room</title>").replace("background:#c8d4d8", "background:#0d1a22")
i0, i1 = DSP.index('<div id="intro">'), DSP.index('<button id="vr">')
DSP = DSP[:i0] + """<div id="intro"><div class="card">
  <h1>DEEPSEA CHALLENGER in your room</h1>
  <p>A hole in your floor opens onto the open ocean over the Challenger Deep, and the 7.3 m submersible James Cameron took alone to its bottom on 26 March 2012
  floats upright in it, its top standing out of the water in your room. Gear from the expedition's dive control stands in front of your windows. Step onto the lift beside it
  and ride down through the water to the pilot sphere's open hatch; climb in, and it shuts behind you. Tell the surface you are ready; the divers let go and the sub sinks out of
  your room and falls, spinning slowly, 10.9 km to the bottom, as it did in 2 h 36 min. Watch on the "virtual viewport" screen, as he did; trim with steel shot as you near the
  bottom, light the floor, drive with the thrusters, take a sample, and drop the ascent weights to rise back into your room and climb out. His hydraulic leak, failed arm and
  lost starboard thrusters happen as on the day (you can turn that off).</p>
  <p>Built from National Geographic's DEEPSEA CHALLENGE pages and expedition journal, Cameron's own accounts, L-3 Nautronix's paper on the acoustic link, the sub's structural
  engineers, WHOI and Gallo et al. 2015 (notes in deepsea_data/DOSSIER.md). The width and depth of the hull, where its thrusters and fins sit, how much of it showed above the
  water and the lie of the sea floor were not published and are estimates. The lift, and a hatch open under water, are made up so that you can get in: Cameron climbed in on deck,
  with the sub on its side, and it was craned over the side of the Mermaid Sapphire. Point at anything to read about it.</p>
  <p><b>Quest 3:</b> mixed reality reads your room and its windows from Space Setup. The panel on your left wrist has the time (real time, or faster) and skips; the panel on
  your left inside the sphere has the sub's switches. Right stick drives and turns, left stick works the vertical thrusters.</p>
  <p>On a screen: the buttons at the bottom take you onto the lift, down, and in through the hatch; drag to look; click the switches; <kbd>W</kbd><kbd>S</kbd> drive, <kbd>A</kbd><kbd>D</kbd> turn, <kbd>R</kbd><kbd>F</kbd> up and down, <kbd>1</kbd>-<kbd>4</kbd> time speed.</p>
  <p class="dim">Click to begin.</p>
</div></div>
""" + DSP[i1:]
(HERE / "deepsea.html").write_text(DSP.replace("__THREE__", three).replace("__SCENE__", (HERE / "deepsea.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote deepsea.html")


# A family tree in 3D, in your room (family.js; the data laid out by family_data/make_family.py from the GEDCOM)
FAMP = CAT.replace("<title>A day in Çatalhöyük, 7000 BC</title>", "<title>The family tree in your room</title>").replace("background:#c8d4d8", "background:#15191e")
i0, i1 = FAMP.index('<div id="intro">'), FAMP.index('<button id="vr">')
FAMP = FAMP[:i0] + """<div id="intro"><div class="card">
  <h1>The family tree in your room</h1>
  <p>The Cozl and Fraundorf family tree, everyone in it, standing in your room in three dimensions. Time runs from left to right: each person is a bar from their birth
  to their death, coloured by where they were born (Bohemia or America). Husband and wife are joined where they married, and a line runs from each couple to each child's
  birth. Height and depth are free, so relatives can stay together and the lines need not cross, as they must on paper.</p>
  <p>Point at anyone (or click them) for their card: dates, places, parents, marriages and children. Their ancestors light up in gold and their descendants in blue.
  Pick out a surname, or the Fraundorfs. A paler bar means a birth year estimated from relatives.</p>
  <p><b>Quest 3: tap to begin in mixed reality.</b> Squeeze a grip to take hold of the tree and move or turn it; the right stick makes it bigger or smaller; the panel on
  your left wrist does the rest. On a screen: drag to turn, scroll to zoom, click someone.</p>
  <p class="dim">From the family's Ancestry GEDCOM: names, dates, places and family links only. Click to begin.</p>
</div></div>
""" + FAMP[i1:]
if (HERE / "family_data" / "family_data.js").exists(): (HERE / "family.html").write_text(FAMP.replace("__THREE__", three).replace("__SCENE__", (HERE / "family_data" / "family_data.js").read_text(encoding="utf-8") + (HERE / "family.js").read_text(encoding="utf-8")), encoding="utf-8")
print("  wrote family.html" if (HERE / "family_data" / "family_data.js").exists() else "  (family.html skipped: no family data)")

# ---------- a link from each program's start card to its credits page (credits/<program>.html, made by make_credits.py) ----------
import re as _re
_OSM_CARD = {"etta1910"}   # (map data used, and its credit not yet on the card)
for _cp in sorted((HERE / "credits").glob("*.html")):
    _k = _cp.stem; _pg = HERE / f"{_k}.html"
    if _k == "index" or not _pg.exists(): continue
    _s = _pg.read_text(encoding="utf-8"); _m = _re.search(r'</div></div>\s*<button id="vr">', _s)
    if not _m: continue
    _x = " · Map data © OpenStreetMap contributors (ODbL)" if _k in _OSM_CARD else ""
    _s = _s[:_m.start()] + f'<p class="dim" style="margin-top:8px"><a href="credits/{_k}.html" target="_blank" rel="noopener" onclick="event.stopPropagation()">Credits and licences</a>{_x}</p>' + _s[_m.start():]
    _pg.write_text(_s, encoding="utf-8")
