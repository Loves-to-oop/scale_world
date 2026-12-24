# make_sounds.py -- sound loops for fens.html: decode, cut, crossfade the ends so they loop, mono, AAC (.m4a via macOS afconvert).
# Sources: /tmp/research/bronze/sounds (each licence checked at source: PD, CC0, CC BY, CC BY-SA only); credits written to ../sounds/credits.json
import subprocess, os, json, re, numpy as np, soundfile as sf
S = "/tmp/research/bronze/sounds/"; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../sounds/")
rows = {}
for ln in open(S + "CREDITS.md", encoding="utf-8"):
    c = [x.strip() for x in ln.split("|")]
    if len(c) > 6 and c[1].endswith((".ogg", ".mp3", ".flac", ".wav")): rows[c[1]] = {"title": re.sub(r"\*", "", c[2]), "url": c[3], "author": c[4], "licence": c[5]}
CLIPS = [("wind", "amb_wind_grass_open_plain_fs139337_felixblume_CC0.mp3", 20, 60), ("bittern", "extra_bittern_boom_HicklingBroad_BL_CCBYSA4.ogg", 0, 14),
         ("curlew", "bird_curlew_call_Skomer_BL-W1CDR0001389_CCBYSA4.ogg", 0, 16), ("lapwing", "bird_lapwing_call_XC247886_Horsto_CCBYSA4.mp3", 0, 18),
         ("skylark", "bird_skylark_song_Skokholm_BL-W1CDR0001421_CCBYSA4.ogg", 0, 30), ("cuckoo", "bird_cuckoo_song_Surrey_BL-W1CDR0001463_CCBYSA4.ogg", 0, 14),
         ("rooks", "bird_rook_colony_Russia_Arkhipov_CCBYSA3.ogg", 0, 20), ("wren", "bird_wren_song_LochGarten_BL-W1CDR0001461_CCBYSA4.ogg", 0, 14),
         ("sheep", "animal_sheep_bleat_outdoors_fs210511_Yuval_CC0.mp3", 0, 20), ("cattle", "animal_cattle_moo_France_fs163727_felixblume_CC0.mp3", 0, 15),
         ("dog", "animal_dog_bark_Amada44_CCBYSA3.ogg", 0, 4), ("fire", "craft_fire_campfire_crackling_fs637523_kyles_CC0.mp3", 0, 30),
         ("voices", "people_crowd_distant_chatter_no_words_fs640254_gecop_CC0.mp3", 0, 30), ("axe", "craft_axe_chopping_branch_fs753925_xkeril_CC0.mp3", 0, 12)]
cred = []
for name, fn, start, dur in CLIPS:
    src = S + fn; wav = f"/tmp/brz_{name}.wav"
    if fn.endswith(".ogg"): x, sr = sf.read(src)
    else: subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI16@44100", src, wav], check=True); x, sr = sf.read(wav)
    x = x.mean(axis=1) if x.ndim > 1 else x
    seg = x[int(start * sr):int((start + dur) * sr)].copy(); f = int(min(1.5, len(seg) / sr / 6) * sr); fade = np.linspace(0, 1, f)
    seg[:f] = seg[:f] * fade + seg[-f:] * (1 - fade); seg = seg[:-f]; seg = seg / (np.abs(seg).max() + 1e-9) * 0.9
    sf.write(wav, seg, sr, subtype="PCM_16"); subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "64000", wav, OUT + name + ".m4a"], check=True)
    r = rows.get(fn, {}); cred.append({"clip": name, "file": fn, **r}); print(name, round(len(seg) / sr, 1), "s", os.path.getsize(OUT + name + ".m4a") // 1024, "KB", r.get("licence"), r.get("author"))
json.dump(cred, open(OUT + "credits.json", "w"), indent=1, ensure_ascii=False)
