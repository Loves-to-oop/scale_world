# make_sounds.py -- the sounds of glen1941.html: cut, filtered, levelled, mono AAC (.m4a via macOS afconvert).
# Sources (credits.json): the USC Optical Sound Effects Library (1930s-40s Hollywood studio recordings of real cars, trains and horns; CC0, as
# designated by its digitiser on archive.org), a 1951 Mercury flathead V8 recorded by lonemonk (Freesound, CC BY 4.0; the same engine family
# as the 1940 Ford's), and birds and insects from Wikimedia Commons and Radio Aporee (public domain or CC BY). The research copies are in
# /tmp/research/glen1940/sounds (list and licences: credits.json there).
# Engine loops are cut where the engine holds a steady speed; "rpm" is the engine speed each loop stands for, from its firing frequency
# relative to the idle, so the page can pitch it to the car's engine speed.
import subprocess, os, json, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, iirnotch, lfilter
S = "/tmp/research/glen1940/sounds/"; OUT = os.path.dirname(os.path.abspath(__file__)) + "/"
SRC = {c["file"]: c for c in json.load(open(S + "credits.json"))}
def load(fn, hp=None, hum=False):
    try: x, sr = sf.read(S + fn)
    except Exception:
        subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI16@44100", S + fn, "/tmp/g41s_in.wav"], check=True, capture_output=True); x, sr = sf.read("/tmp/g41s_in.wav")
    x = x.mean(axis=1) if x.ndim > 1 else x
    if hum:   # the optical tracks' mains hum
        for f in (60, 120, 180, 240): b, a = iirnotch(f, 8, sr); x = lfilter(b, a, x)
    if hp: x = sosfilt(butter(4, hp, "highpass", fs=sr, output="sos"), x)
    return x, sr
def save(x, sr, name):
    sf.write("/tmp/g41s_out.wav", x, sr, subtype="PCM_16"); subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "48000", "-c", "1", "/tmp/g41s_out.wav", OUT + name + ".m4a"], check=True, capture_output=True); return os.path.getsize(OUT + name + ".m4a") // 1024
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
M1, M2, M3 = "fs_engine_start_idle__1951_Mercury_flathead_V8_Warm_start_and_idle_lonemonk_62564.mp3", "fs_engine_idle_rev__1951_Mercury_flathead_V8_Idle_and_Throttle_2_lonemonk_62567.mp3", "fs_engine_idle_rev__1951_Mercury_flathead_V8_Idle_and_Throttle_lonemonk_62566.mp3"
# the engine: idle (about 70 Hz in the recording), fast idle (134 Hz) and revving (180 Hz); and a period car driving steadily, for the sound under load
L("eng_idle", M1, 12, 30, hp=30, rms=0.12, xf=0.6, rpm=600)
L("eng_mid", M1, 1.3, 3.4, hp=30, rms=0.14, xf=0.25, rpm=1150)
L("eng_high", M2, 33.6, 37.4, hp=30, rms=0.15, xf=0.3, rpm=1550)
L("eng_load", "usc_engine_running__G13-19-Car_Steady_30_MPH.flac", 20, 60, hp=70, hum=True, rms=0.1, xf=1.0, rpm=1300)
O("eng_start", M1, 0, 3.6, hp=30, peak=0.8)
O("eng_crank", "fs_engine_start__1951_Mercury_flathead_V8_Turnover_and_Cold_Start_lonemonk_62565.mp3", 3.5, 9.0, hp=30, peak=0.7)
# tyres on gravel, the door, the gearshift, the horns
L("gravel", "usc_tyres_gravel__R16-21-Large_Truck_on_Gravel.flac", 10, 40, hp=200, hum=True, rms=0.1)
O("door", "usc_door__R03-15-Old_Auto_Door_Open_and_Close.flac", 0, 6, hp=80, hum=True)
C("shift", "usc_gear_change__VEHMisc_Car_gear_shift_lever_CS_USC.flac", 2, 0.8, hp=120, hum=True)
C("horn", "usc_horn__G37-07-Ford_V-8_Horn.flac", 2, 1.2, hp=150, hum=True)
C("horn_other", "usc_horn__G37-04-1941_Buick_Horn.flac", 1, 1.2, hp=150, hum=True); C("horn_other", "usc_horn__R12-43-Old_Car_Horns.flac", 2, 1.0, hp=150, hum=True)
# the countryside in September: dog-day cicadas and birds by day, katydids and crickets at night
L("cicada", "ia_cicadas__Cicadas_Wabash_River_Linn_Grove_IN_Westhues.flac", 5, 35, hp=1500, rms=0.08)
L("country", "ia_countryside__Birdsong_and_cicadas_Mississinewa_Lake_IN_Jacoby.mp3", 2, 50, hp=150, rms=0.07)
L("night", "cm_katydid_night__Pterophylla_camellifolia_Naperville_peterwchen.wav", 0.5, 13, hp=800, rms=0.07)
L("crickets", "usc_crickets__G16-07-Crickets_Near_and_Far.flac", 5, 45, hp=1200, hum=True, rms=0.06)
C("meadowlark", "cm_meadowlark__Eastern_Meadowlark_McGrane.ogg", 3, 2.5, hp=900)
C("blackbird", "cm_redwinged_blackbird__Red-winged_Blackbird_McGrane.ogg", 2, 2.0, hp=700); C("blackbird", "cm_redwinged_blackbird__Agelaius_phoeniceus_USFWS.ogg", 2, 2.0, hp=700)
C("bobwhite", "cm_bobwhite__Bobwhite_McGrane.ogg", 2, 2.0, hp=600)
# steam trains: passing, the whistle near and far
L("chuff", "usc_train_passing__G47-10-Steam_Train_Passes_By.flac", 40, 75, hp=60, hum=True, rms=0.12)
O("whistle", "usc_train_whistle__G47-03-Steam_Train_Whistle.flac", 2, 8.5, hp=150, hum=True); O("whistle", "usc_train_whistle__G48-21-Steam_Train_Locomotive_Whistles.flac", 0.8, 2.8, hp=150, hum=True)
O("whistle_far", "usc_train_whistle_distant__G48-07-Distant_Steam_Train_Whistle.flac", 0.8, 3.2, hp=150, hum=True)
json.dump(J, open(OUT + "credits.json", "w"), indent=1, ensure_ascii=False)
print("TOTAL KB", sum(os.path.getsize(OUT + f) for f in os.listdir(OUT) if f.endswith(".m4a")) // 1024)
