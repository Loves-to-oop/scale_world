# make_sounds.py -- the sounds of boston1706.html: cut, filtered, levelled, mono AAC (.m4a via macOS afconvert).
# Sources (credits.json): the USC Cinema sound effects collection on archive.org (recordings from film and television effects libraries, digitised
# and dedicated CC0 by USC), and birds, a bell and a newborn's cry from Wikimedia Commons (public domain or CC0). The research copies and their
# licences are in /tmp/research/boston1706/assets (credits.json there). None of these were recorded in Boston; each stands in for a sound of the
# day: the meetinghouse bell (a single village church bell swung, rung for the Angelus in Rudziczka, Poland), the winter wind, water lapping at
# the wharves and timbers creaking, herring gulls (the European species: no free recording of the American one was found), American crows,
# blue jays and black-capped chickadees (the right species; all winter in Boston), and a newborn crying.
import subprocess, os, json, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, iirnotch, lfilter
S = "/tmp/research/boston1706/assets/"; OUT = os.path.dirname(os.path.abspath(__file__)) + "/"
SRC = {c["file"]: c for c in json.load(open(S + "credits.json"))}
def load(fn, hp=None, hum=False):
    try: x, sr = sf.read(S + fn)
    except Exception:
        subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI16@44100", S + fn, "/tmp/b06s_in.wav"], check=True, capture_output=True); x, sr = sf.read("/tmp/b06s_in.wav")
    x = x.mean(axis=1) if x.ndim > 1 else x
    if hum:   # the optical tracks' mains hum
        for f in (60, 120, 180, 240): b, a = iirnotch(f, 8, sr); x = lfilter(b, a, x)
    if hp: x = sosfilt(butter(4, hp, "highpass", fs=sr, output="sos"), x)
    return x, sr
def save(x, sr, name):
    sf.write("/tmp/b06s_out.wav", x, sr, subtype="PCM_16"); subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "48000", "-c", "1", "/tmp/b06s_out.wav", OUT + name + ".m4a"], check=True, capture_output=True); return os.path.getsize(OUT + name + ".m4a") // 1024
def loop(fn, a, b, hp=None, hum=False, rms=0.1, xf=None):
    x, sr = load(fn, hp, hum); seg = x[int(a * sr):int(b * sr)].copy(); f = int((xf or min(1.0, (b - a) / 5)) * sr); fade = np.linspace(0, 1, f)
    seg[:f] = seg[:f] * fade + seg[-f:] * (1 - fade); seg = seg[:-f]; seg *= rms / (np.sqrt(np.mean(seg ** 2)) + 1e-9); return np.clip(seg, -0.98, 0.98), sr
def one(fn, a, b, hp=None, hum=False, peak=0.85):
    x, sr = load(fn, hp, hum); seg = x[int(a * sr):int(b * sr)].copy(); f = int(0.03 * sr); seg[:f] *= np.linspace(0, 1, f); seg[-f * 4:] *= np.linspace(1, 0, f * 4); seg *= peak / (np.abs(seg).max() + 1e-9); return seg, sr
def calls(fn, n, L, hp=None, hum=False, a=0, b=None, peak=0.85):
    x, sr = load(fn, hp, hum); x = x[int(a * sr):int((b or len(x) / sr) * sr)]; w = int(L * sr); hop = w // 4
    e = np.array([np.sqrt(np.mean(x[i:i + w] ** 2)) for i in range(0, max(1, len(x) - w), hop)]); out, used = [], []
    for k in np.argsort(-e):
        i = k * hop
        if any(abs(i - j) < w for j in used): continue
        used.append(i); seg = x[i:i + w].copy(); f = int(0.06 * sr); seg[:f] *= np.linspace(0, 1, f); seg[-f * 3:] *= np.linspace(1, 0, f * 3); seg *= peak / (np.abs(seg).max() + 1e-9); out.append(seg)
        if len(out) >= n: break
    return out, sr
J = []
def add(kind, fn, segs, sr, how, **extra):
    k0 = sum(1 for j in J if j["kind"] == kind); c = SRC[fn]
    for k, seg in enumerate(segs, k0):
        kb = save(seg, sr, f"{kind}_{k}"); J.append({"kind": kind, "clip": f"{kind}_{k}", "file": fn, "how": how, "title": c["title"], "author": c["author"], "licence": c["licence"], "url": c["url"], **extra}); print(f"{kind}_{k}", round(len(seg) / sr, 1), "s", kb, "KB", c["licence"])
def L(kind, fn, a, b, **kw): extra = {k: kw.pop(k) for k in list(kw) if k in ("rpm",)}; seg, sr = loop(fn, a, b, **kw); add(kind, fn, [seg], sr, f"loop {a}-{b} s", **extra)
def O(kind, fn, a, b, **kw): seg, sr = one(fn, a, b, **kw); add(kind, fn, [seg], sr, f"{a}-{b} s")
def C(kind, fn, n, l, **kw): segs, sr = calls(fn, n, l, **kw); add(kind, fn, segs, sr, f"{n} of {l} s")
# the meetinghouse bell, rung before each meeting (a single bell swung; the loop is cut between strokes)
L("bell", "sounds/commons/Rudziczka_ko_ci_Tr_jcy_wi_tej_dzwon_Anio_Pa_ski.mp3", 0.5, 15.5, hp=120, rms=0.16, xf=0.6)
# wind: a steady cold bed and a light one; water lapping at the wharves; ship timbers creaking
L("wind", "sounds/usc/WIND_Cold_Arctic_wind_CS_USC.mp3", 2, 80, hp=60, rms=0.08, xf=2.0)
L("wind_light", "sounds/usc/G56_31_Light_Outdoor_Wind.mp3", 2.5, 27, hp=120, rms=0.06, xf=1.5)
L("water", "sounds/usc/G54_04_Pier_Lap.mp3", 3, 120, hp=90, rms=0.09, xf=2.0)
C("creak", "sounds/usc/G27_11_Ship_Creaks.mp3", 4, 3.0, hp=150, a=18, b=55)
# birds of a Boston winter, and the gulls of the harbour
C("gull", "sounds/commons/XC707075_European_Herring_Gull_Larus_argentatus.mp3", 4, 2.2, hp=450)
C("crow", "sounds/commons/American_Crow.ogg", 3, 2.0, hp=300); C("crow", "sounds/commons/Corvus_brachyrhynchos_call.ogg", 2, 2.0, hp=300)
C("jay", "sounds/commons/Blue_Jay.ogg", 3, 1.6, hp=500)
C("chickadee", "sounds/commons/Black_capped_Chickadee_201947598.wav", 3, 1.8, hp=1500)
# a newborn crying (near Benjamin, carried to meeting; and the odd infant in its mother's arms)
C("baby", "sounds/commons/Crying_newborn_baby.ogg", 3, 3.0, hp=250)
json.dump(J, open(OUT + "credits.json", "w"), indent=1, ensure_ascii=False)
print("TOTAL KB", sum(os.path.getsize(OUT + f) for f in os.listdir(OUT) if f.endswith(".m4a")) // 1024)
