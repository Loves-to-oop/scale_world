# make_sounds.py -- the sounds of London 1285 (london_sound.js): cut, filtered, levelled, mono AAC (.m4a via macOS afconvert).
# Every source is CC0 1.0 or public domain, its licence checked on its own page (list: credits.json, from /tmp/research/london_sounds/CREDITS.md).
# Loops: a steady stretch, the ends crossfaded so it loops without a seam, levelled to the same loudness. Calls: the loudest few bursts, short.
import subprocess, os, json, re, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt
S = "/tmp/research/london_sounds/"; OUT = os.path.dirname(os.path.abspath(__file__)) + "/"
rows = {}
for ln in open(S + "CREDITS.md", encoding="utf-8"):
    c = [x.strip() for x in ln.split("|")]
    if len(c) > 7 and re.search(r"\.(mp3|wav|m4a|ogg)$", c[1]): rows[c[1]] = {"title": c[2], "url": "https://" + c[3] if not c[3].startswith("http") else c[3], "author": c[4], "licence": c[5]}
def load(fn, hp=None):
    wav = "/tmp/lsnd_in.wav"; subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI16@44100", S + fn, wav], check=True, capture_output=True); x, sr = sf.read(wav); x = x.mean(axis=1) if x.ndim > 1 else x
    if hp: x = sosfilt(butter(4, hp, "highpass", fs=sr, output="sos"), x)
    return x, sr
def save(x, sr, name):
    wav = "/tmp/lsnd_out.wav"; sf.write(wav, x, sr, subtype="PCM_16"); subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "40000", "-c", "1", wav, OUT + name + ".m4a"], check=True, capture_output=True); return os.path.getsize(OUT + name + ".m4a") // 1024
def loop(fn, a, b, hp=None, rms=0.08):
    x, sr = load(fn, hp); seg = x[int(a * sr):int(b * sr)].copy(); f = int(min(1.5, (b - a) / 6) * sr); fade = np.linspace(0, 1, f)
    seg[:f] = seg[:f] * fade + seg[-f:] * (1 - fade); seg = seg[:-f]; seg *= rms / (np.sqrt(np.mean(seg ** 2)) + 1e-9); seg = np.clip(seg, -0.98, 0.98); return seg, sr
def calls(fn, n, L, hp=None, a=0, b=None, peak=0.85):
    x, sr = load(fn, hp); x = x[int(a * sr):int((b or len(x) / sr) * sr)]; w = int(L * sr); hop = w // 4
    e = np.array([np.sqrt(np.mean(x[i:i + w] ** 2)) for i in range(0, max(1, len(x) - w), hop)]); out, used = [], []
    for k in np.argsort(-e):
        i = k * hop
        if any(abs(i - j) < w for j in used): continue
        used.append(i); seg = x[i:i + w].copy(); f = int(0.08 * sr); seg[:f] *= np.linspace(0, 1, f); seg[-f * 3:] *= np.linspace(1, 0, f * 3); seg *= peak / (np.abs(seg).max() + 1e-9); out.append(seg)
        if len(out) >= n: break
    return out, sr
J = []
def add(kind, fn, segs, sr, how):
    k0 = sum(1 for j in J if j["kind"] == kind)
    for k, seg in enumerate(segs, k0):
        kb = save(seg, sr, f"{kind}_{k}"); J.append({"kind": kind, "clip": f"{kind}_{k}", "file": fn, "how": how, **rows.get(fn, {})}); print(f"{kind}_{k}", round(len(seg) / sr, 1), "s", kb, "KB", rows.get(fn, {}).get("licence"))
def L(kind, fn, a, b, hp=None, rms=0.08): seg, sr = loop(fn, a, b, hp, rms); add(kind, fn, [seg], sr, f"loop {a}-{b} s")
def C(kind, fn, n, l, hp=None, a=0, b=None): segs, sr = calls(fn, n, l, hp, a, b); add(kind, fn, segs, sr, f"{n} calls of {l} s")
# beds
L("crowd", "crowd_murmur_distant_flemish_fs640254_gecop_CC0.mp3", 10, 70, hp=120)
L("wind", "wind_open_field_fs553733_Globofonia_CC0.mp3", 10, 40, hp=80, rms=0.06)
L("river", "pier_lap_wood_creak_fs438839_craigsmith_CC0.mp3", 106, 136, hp=80)
L("rush", "weir_thundering_close_mono_fs423925_OutofPhaze_CC0.mp3", 14, 44, hp=60, rms=0.1)
L("fire", "fire_fireplace_old_house_low_fs484338_BonnyOrbit_CC0.mp3", 24, 54, hp=60)
L("sparrows", "house_sparrows_large_flock_fs706495_SEF7_CC0.mp3", 192, 222, hp=300)
# work and wheels (loops tied to a place or a cart)
L("anvil", "blacksmith_hammering_anvil_fs254370_Emmaproductions_CC0.mp3", 32, 62, hp=150, rms=0.1)
L("chisel", "stonemason_shaping_stone_wales_fs812116_achats57_CC0.mp3", 3, 38, hp=150, rms=0.09)
L("chisel", "chisel_struck_with_wooden_mallet_fs675978_craigsmith_CC0.mp3", 0, 20, hp=120, rms=0.09)
L("mallet", "chisel_struck_with_wooden_mallet_fs675978_craigsmith_CC0.mp3", 2, 24, hp=120, rms=0.08)
L("mallet", "handsaw_sawing_wood_fs511738_SamuelGremaud_CC0.mp3", 2, 32, hp=150, rms=0.07)
L("hooves", "horses_walking_gravel_fs233345_Ornery_CC0.mp3", 3, 30, hp=120)
L("cart", "ox_cart_wooden_wheels_fs437078_craigsmith_CC0.mp3", 18, 48, hp=80)
L("cart", "horse_cart_old_creaking_fs538438_brunoauzet_CC0.mp3", 0, 24, hp=80)
# bells: a stretch of tolling from each (parish), a great bell swinging (St Paul's, the curfew)
L("bell", "bell_toll_distant_english_village_fs824588_TicAshfield_CC0.mp3", 8, 29, rms=0.12)
L("bell", "bell_toll_single_funeral_fs454855_SamuelGremaud_CC0.mp3", 11, 41, rms=0.12)
L("bell", "bells_funeral_medieval_church_coupiac_fs329324_aoristos_CC0.mp3", 8, 28, rms=0.12)
L("bell", "bell_toll_gothic_church_fs180330_Aeonemi_CC0.mp3", 14, 44, rms=0.12)
L("bell_big", "bell_toll_major_bell_angelus_dardine_wc_CiroliniP_CC0.mp3", 40, 75, rms=0.14)
# calls
C("pig", "pig_grunting_close_limousin_fs158746_felixblume_CC0.mp3", 4, 3, hp=80); C("pig", "pigs_grunting_sniffing_fs692838_brunoauzet_CC0.mp3", 3, 3, hp=80)
C("sheep", "sheep_bleating_farm_fs383144_zachrau_CC0.mp3", 4, 3, hp=100)
C("hens", "chickens_henhouse_patagonia_fs187549_felixblume_CC0.mp3", 4, 5, hp=150, a=10)
C("geese", "geese_farmyard_pigeons_fs528945_fthgurdy_CC0.mp3", 3, 4, hp=150); C("geese", "geese_honking_gaggle_fs149192_videog_CC0.mp3", 2, 5, hp=150)
C("dog", "dog_barks_distant_rural_fs737196_Sadiquecat_CC0.mp3", 3, 3, hp=150)
C("horse", "horse_neigh_fs510903_Lydmakeren_CC0.mp3", 2, 3, hp=100); C("horse", "horse_snort_walking_fs538697_brunoauzet_CC0.mp3", 2, 2.5, hp=100)
C("kite", "red_kite_calls_norfolk_inat132659_glennj_CC0.mp3", 2, 3, hp=300); C("kite", "red_kite_calls_wallingford_inat758356_tomaugust_CC0.wav", 3, 2.5, hp=300); C("kite", "red_kite_calls_hertfordshire_inat175880_batchwoodjeff_CC0.mp3", 2, 2.5, hp=300)
C("raven", "ravens_two_calling_estonia_fs849152_inspire153_CC0.mp3", 3, 2.5, hp=150); C("raven", "ravens_chorus_roost_denmark_fs251789_jeo_CC0.mp3", 2, 3, hp=150, a=600, b=660)
C("rook", "rooks_nesting_gloucestershire_fs434847_mikestranks_CC0.mp3", 3, 3, hp=200); C("rook", "rooks_calling_tartu_inat175510_reosarevok_CC0.wav", 2, 3, hp=200)
C("jackdaw", "jackdaws_calling_lexy_france_inat502200_flaview_CC0.wav", 3, 2.5, hp=200); C("jackdaw", "jackdaws_finland_fs736975_northern87_CC0.mp3", 2, 3, hp=200, a=94, b=122)
C("gull", "herring_gull_flight_call_normandy_wc_SonothequeADVL_CC0.mp3", 2, 3, hp=200); C("gull", "herring_gulls_coast_anglesey_fs372213_achats57_CC0.mp3", 2, 3, hp=200)
C("oars", "oar_small_boat_river_close_fs525030_brunoauzet_CC0.mp3", 3, 5, hp=100, a=6, b=40)
json.dump(J, open(OUT + "credits.json", "w"), indent=1, ensure_ascii=False)
print("TOTAL KB", sum(os.path.getsize(OUT + f) for f in os.listdir(OUT) if f.endswith(".m4a")) // 1024)
