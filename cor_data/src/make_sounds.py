# make_sounds.py -- the loops for cor.html: decode, cut 60 s, crossfade the ends so they loop, mono, AAC (.m4a via macOS afconvert).
# Sources and licences in ../sounds/credits.json (written here).
import subprocess, os, json, numpy as np, soundfile as sf
S = "/tmp/research/cor_sub/assets/sounds/"; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../sounds/")
CLIPS = [
 ("river", S + "freesound_previews/river_ambience/fs148319_Hydrophone_under_North_Saskatchewan_River_Edmonton.mp3", 30, "Hydrophone under North Saskatchewan River, Edmonton", "darren154", "CC0 1.0", "https://freesound.org/people/darren154/sounds/148319/", "under the water: a large silty river (not the Mississippi: no recording of it under water was found under a usable licence)"),
 ("bed", S + "usgs_colorado_bedload/CATA02_060619-223037.flac", 0, "Stationary hydrophone, Upper Colorado River, June 2019 (bedload moving)", "U.S. Geological Survey (Kohn et al., 2019)", "Public domain", "https://www.sciencebase.gov/catalog/item/5e29efd0e4b0a79317cf8062", "sediment moving on the bed, kept quiet (a gravel-bed river; this one is sand)"),
 ("hum", S + "freesound_previews/submarine_interior/fs465472_Submarine_internal.mp3", 20, "Submarine internal", "blaukreuz", "CC0 1.0", "https://freesound.org/people/blaukreuz/sounds/465472/", "the cabin: a designed ambience (no recording inside a small modern submersible was found)"),
 ("prop", S + "freesound_previews/boat_engine_underwater/fs711457_boat_propeller_under_water_3_18_PM_220920_0532.mp3", 30, "boat propeller under water 3.18 PM 220920_0532", "klankbeeld", "CC BY 4.0", "https://freesound.org/people/klankbeeld/sounds/711457/", "the thrusters, louder with speed (a boat's propeller under water)"),
 ("surface", S + "freesound_previews/mississippi_in_air/fs157370_RiverWavesLappingBargeJune22012_wav.mp3", 5, "RiverWavesLappingBargeJune22012", "kvgarlic", "CC0 1.0", "https://freesound.org/people/kvgarlic/sounds/157370/", "at the surface: water lapping, recorded on the Mississippi between Illinois and Missouri")]
cred = []
for name, src, start, title, author, lic, url, use in CLIPS:
    wav = f"/tmp/cor_{name}.wav"; subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI16@44100", src, wav], check=True)
    x, sr = sf.read(wav); x = x.mean(axis=1) if x.ndim > 1 else x
    L = min(len(x) - int(start * sr), 60 * sr); seg = x[int(start * sr):int(start * sr) + L].copy()
    f = int(2.0 * sr); fade = np.linspace(0, 1, f); seg[:f] = seg[:f] * fade + seg[-f:] * (1 - fade); seg = seg[:-f]   # loop crossfade
    seg = seg / (np.abs(seg).max() + 1e-9) * 0.9; sf.write(wav, seg, sr, subtype="PCM_16")
    subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "96000", wav, OUT + name + ".m4a"], check=True)
    cred.append({"clip": name, "title": title, "author": author, "licence": lic, "url": url, "use": use}); print(name, round(len(seg) / sr, 1), "s", os.path.getsize(OUT + name + ".m4a") // 1024, "KB")
json.dump(cred, open(OUT + "credits.json", "w"), indent=1)
