# Cuts the recordings (see CREDITS in sounds/credits.json) into short clips for the worlds: mono, trimmed, high-passed, levelled, faded,
# encoded as AAC (m4a) with macOS afconvert. Run with a Python that has numpy and soundfile. Source files in SRC.
import json, subprocess, sys, tempfile
from pathlib import Path
import numpy as np, soundfile as sf
SRC = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/research/audio"); OUT = Path(__file__).parent
# kind, file, [segments in s], high-pass Hz, species, author, licence, source url
CLIPS = [
 ("sparrow", "town_house_sparrow_song_XC108385_Kurthy_CCBYSA4.mp3", [(0, 9), (12, 21)], 300, "House sparrow (Passer domesticus)", "Alexander Kurthy (xeno-canto XC108385)", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Passer_domesticus_-_House_Sparrow_XC108385.mp3"),
 ("sparrow", "town_house_sparrow_tschilp_Sardin_CC0.oga", [(0, 6.2)], 300, "House sparrow (Passer domesticus)", "Joseph Sardin", "CC0 1.0", "https://commons.wikimedia.org/wiki/File:Joseph_Sardin_-_Passer_domesticus_tschilp_call.oga"),
 ("crow", "town_hooded_crow_Tehran_XC347296_Jamali_CCBYSA4.mp3", [(3.5, 6.1)], 200, "Hooded crow (Corvus cornix)", "Kaveh Jamali (xeno-canto XC347296)", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Corvus_cornix_-_Hooded_Crow_XC347296.mp3"),
 ("crow", "town_hooded_crow_Finland_Mysid_PD.ogg", [(0.5, 4.5)], 200, "Hooded crow (Corvus cornix)", "Oona Räisänen (Mysid)", "Public domain", "https://commons.wikimedia.org/wiki/File:Corvus_cornix.ogg"),
 ("hoopoe", "town_hoopoe_Arkhipov_CCBYSA3.ogg", [(0, 7.2)], 150, "Hoopoe (Upupa epops)", "Vladimir Yu. Arkhipov", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Upupa_epops.ogg"),
 ("hoopoe", "town_hoopoe_song_XC108366_Kurthy_CCBYSA4.mp3", [(0, 10)], 150, "Hoopoe (Upupa epops)", "Alexander Kurthy (xeno-canto XC108366)", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Upupa_epops_-_Eurasian_Hoopoe_XC108366.mp3"),
 ("swift", "town_common_swift_screams_Jugru_CCBYSA3.ogg", [(6.5, 16.5)], 1000, "Common swift (Apus apus)", "Jugrü", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Mauersegler.ogg"),
 ("warbler", "river_great_reed_warbler_Macta_Metzmacher_CCBYSA4.wav", [(0.5, 9.5), (14, 23)], 400, "Great reed warbler (Acrocephalus arundinaceus)", "Maxime Metzmacher", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Acro_arundinaceus_song.wav"),
 ("warbler", "river_great_reed_warbler_Dragonetti_CCBYSA3.ogg", [(0, 10.6)], 400, "Great reed warbler (Acrocephalus arundinaceus)", "Marco Dragonetti", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Acrocephalus_arundinaceus_1.ogg"),
 ("francolin", "river_black_francolin_KalaTitar_SomeshTripathi_CC0.ogg", [(14.3, 17.2), (26.8, 30.2), (59.8, 63.3)], 300, "Black francolin (Francolinus francolinus)", "Somesh Tripathi", "CC0 1.0", "https://commons.wikimedia.org/wiki/File:Kala_titar.ogg"),
 ("francolin", "river_black_francolin_Cyprus_iNat1772944_Narbutas_CCBY4.wav", [(0, 4.5)], 300, "Black francolin (Francolinus francolinus)", "Aurelijus Narbutas (iNaturalist)", "CC BY 4.0", "https://www.inaturalist.org/observations/339436065"),
 ("heron", "river_grey_heron_XC432231_vanBruggen_CCBYSA4.mp3", [(1, 6.5), (7, 12.5)], 150, "Grey heron (Ardea cinerea)", "Joost van Bruggen (xeno-canto XC432231)", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Ardea_cinerea_-_Grey_Heron_XC432231.mp3"),
 ("egret", "river_little_egret_XC432219_vanBruggen_CCBYSA4.mp3", [(1, 8), (8, 15)], 200, "Little egret (Egretta garzetta)", "Joost van Bruggen (xeno-canto XC432219)", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Egretta_garzetta_-_Little_Egret_XC432219.mp3"),
 ("kingfisher", "river_pied_kingfisher_Amada44_CCBYSA4.ogg", [(1, 5)], 600, "Pied kingfisher (Ceryle rudis)", "Amada44", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Ceryle_rudis_chirping.ogg"),
 ("kingfisher", "river_pied_kingfisher_group_XC513883_Ndungu_CCBYSA4.mp3", [(0, 8.5), (8.5, 17)], 600, "Pied kingfisher (Ceryle rudis)", "Anne Ndung'u (xeno-canto XC513883)", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Ceryle_rudis_-_Pied_Kingfisher_XC513883.mp3"),
 ("beeeater", "river_bee_eater_XC477953_Christe_CCBYSA4.mp3", [(0, 10.5)], 600, "European bee-eater (Merops apiaster)", "Pascal Christe (xeno-canto XC477953)", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Merops_apiaster_-_European_Bee-eater_XC477953.mp3"),
 ("frogs", "river_marsh_frog_chorus_Bulgaria_Boevski_CCBYSA4.ogg", [(30, 60)], 100, "Marsh frog (Pelophylax ridibundus), chorus", "Dimitǎr Boevski", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Pelophylax_ridibundus_at_Mali_lag,_Botevgrad,_Bulgaria.ogg"),
 ("frog", "river_marsh_frog_calls_Essex_Llivermore_CCBYSA4.ogg", [(0, 8.5)], 100, "Marsh frog (Pelophylax ridibundus)", "Llivermore", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Marsh_frog_(Pelophylax_ridibundus)_call.ogg"),
 ("owl", "night_little_owl_XC432927_vanBruggen_CCBYSA4.mp3", [(1, 8.5)], 300, "Little owl (Athene noctua)", "Joost van Bruggen (xeno-canto XC432927)", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Athene_noctua_-_Little_Owl_XC432927.mp3"),
 ("owl", "night_little_owl_XC431980_vanBruggen_CCBYSA4.mp3", [(0.5, 11.5)], 300, "Little owl (Athene noctua)", "Joost van Bruggen (xeno-canto XC431980)", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Athene_noctua_-_Little_Owl_XC431980.mp3"),
 ("jackal", "night_golden_jackal_Mardin_iNat1530578_Puff_CC0.m4a", [(3, 26)], 200, "Golden jackal (Canis aureus), Mardin, Upper Mesopotamia", "Felix Puff (iNaturalist)", "CC0 1.0", "https://www.inaturalist.org/observations/290749152"),
 ("jackal", "night_golden_jackal_Greece_fs539810_denkmal_CC0.mp3", [(0, 20)], 200, "Golden jackal (Canis aureus)", "denkmal (Freesound)", "CC0 1.0", "https://freesound.org/people/denkmal/sounds/539810/"),
 ("crickets", "night_field_cricket_Gryllus_bimaculatus_Israel_Rickjpelleg_CCBYSA4.oga", [(2, 22)], 1500, "Field cricket (Gryllus bimaculatus), Israel", "Rickjpelleg", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Cricket_Gryllus_bimaculatus_Chirps.oga"),
 ("donkey", "animal_donkey_bray_France_felixblume_CC0.wav", [(0, 12)], 80, "Donkey", "Felix Blume", "CC0 1.0", "https://commons.wikimedia.org/wiki/File:157763_felix-blume_a-donkey-is-braying-in-his-enclosure-in-south-of-france.wav"),
 ("donkey", "animal_donkey_bray_Cyprus_Warperup_CCBYSA3.ogg", [(0.5, 13)], 80, "Donkey", "Warper up", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Домашний_Осёл,_Киприотский.ogg"),
 ("sheep", "animal_sheep_bleat_earthcalling_PD.ogg", [(0.5, 2.5), (5, 7)], 150, "Sheep", "earthcalling (PDSounds)", "Public domain", "https://commons.wikimedia.org/wiki/File:Sheep_bleating.ogg"),
 ("sheep", "animal_sheep_flock_fs668661_SergioJbs_CC0.mp3", [(0, 9), (14, 23)], 150, "Sheep, a flock", "SergioJbs (Freesound)", "CC0 1.0", "https://freesound.org/people/SergioJbs/sounds/668661/"),
 ("goat", "animal_goats_herd_bleating_stephan_PD.ogg", [(0, 10), (33, 42.5)], 150, "Goats, a herd", "stephan (PDSounds)", "Public domain", "https://commons.wikimedia.org/wiki/File:Herd_of_goats_bleating.ogg"),
 ("cow", "animal_cattle_moo_France_fs163727_felixblume_CC0.mp3", [(0, 4)], 60, "Cattle", "Felix Blume (Freesound)", "CC0 1.0", "https://freesound.org/people/felix.blume/sounds/163727/"),
 ("cow", "animal_cattle_moo_Pitlochry_MichaeltheFox8621_CCBYSA4.ogg", [(0, 3.5)], 60, "Cattle", "MichaeltheFox8621", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Single_Cow_Moo.ogg"),
 ("dog", "animal_dog_bark_Amada44_CCBYSA3.ogg", [(0, 4)], 150, "Dog", "Amada44", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Barking_of_a_dog_2.ogg"),
 ("dog", "animal_dog_bark_Rome_NicholasGemini_CCBYSA3.ogg", [(1, 9)], 150, "Dog, distant", "Nicholas Gemini", "CC BY-SA 3.0", "https://commons.wikimedia.org/wiki/File:Barking_dog_in_Rome.ogg"),
 ("palms", "ambient_wind_palm_trees_fs384550_felixblume_CC0.mp3", [(0, 25)], 120, "Wind in palm trees", "Felix Blume (Freesound)", "CC0 1.0", "https://freesound.org/people/felix.blume/sounds/384550/"),
 ("lapping", "ambient_river_lapping_Hudson_fs318064_ceich93_CC0.mp3", [(0, 30)], 60, "River water lapping on the shore", "ceich93 (Freesound)", "CC0 1.0", "https://freesound.org/people/ceich93/sounds/318064/"),
]
LOOPS = {"frogs", "crickets", "palms", "lapping"}   # beds that play continuously: crossfaded end to start
def strip_skeleton(path):   # some Commons .ogg files carry an Ogg Skeleton stream libsndfile can't read: keep only the audio pages
    b = path.read_bytes(); out = bytearray(); i = 0; skel = None
    while i < len(b):
        assert b[i:i + 4] == b"OggS"; nseg = b[i + 26]; L = 27 + nseg + sum(b[i + 27:i + 27 + nseg]); serial = b[i + 14:i + 18]; body = b[i + 27 + nseg:i + L]
        if body.startswith(b"fishead") or body.startswith(b"fisbone"): skel = serial
        if serial != skel: out += b[i:i + L]
        i += L
    tmp = Path(tempfile.mkdtemp()) / "a.ogg"; tmp.write_bytes(bytes(out)); return tmp
def load(path):
    if path.suffix == ".ogg" and b"fishead" in path.read_bytes()[:200]: path = strip_skeleton(path)
    if path.suffix == ".m4a":
        tmp = Path(tempfile.mkdtemp()) / "x.wav"; subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI16", str(path), str(tmp)], check=True); path = tmp
    d, sr = sf.read(str(path), always_2d=True); return d.mean(axis=1), sr
def highpass(x, sr, f):   # two passes of a first-order high-pass
    a = 1 / (1 + 2 * np.pi * f / sr)
    for _ in range(2):
        y = np.zeros_like(x); prev_x = prev_y = 0.0
        for i in range(len(x)): prev_y = a * (prev_y + x[i] - prev_x); prev_x = x[i]; y[i] = prev_y
        x = y
    return x
def level(x, sr, target=-16.0):   # loudest half-second to the target RMS, peaks held under -1 dBFS
    w = int(sr * 0.5); best = max((np.sqrt(np.mean(x[i:i + w] ** 2)) for i in range(0, max(1, len(x) - w), w // 4)), default=1e-9)
    g = 10 ** (target / 20) / max(best, 1e-9); g = min(g, 10 ** (-1 / 20) / max(np.max(np.abs(x)), 1e-9)); return x * g
credits, index = [], {}
for kind, fname, segs, hp, species, author, lic, url in CLIPS:
    x, sr = load(SRC / fname)
    for (a, b) in segs:
        y = x[int(a * sr):int(b * sr)].astype(np.float64)
        y = highpass(y, sr, hp); y = level(y, sr, -20.0 if kind in LOOPS else -16.0)
        if kind in LOOPS:   # loop: crossfade the last second into the first
            n = int(sr * 1.0); fade = np.linspace(0, 1, n); y[:n] = y[:n] * fade + y[-n:] * (1 - fade); y = y[:-n]
        else:   # trim the silence at either end (an envelope under a tenth of its peak), keeping a little air
            w = max(1, int(sr * 0.05)); env = np.array([np.sqrt(np.mean(y[i:i + w] ** 2)) for i in range(0, len(y), w)]); on = np.nonzero(env > 0.1 * env.max())[0]
            i0 = max(0, (on[0] - 3) * w); i1 = min(len(y), (on[-1] + 5) * w); y = y[i0:i1]
            n = int(sr * 0.03); y[:n] *= np.linspace(0, 1, n); y[-n:] *= np.linspace(1, 0, n)
        k = index.get(kind, 0); index[kind] = k + 1; name = f"{kind}_{k}"
        tmp = Path(tempfile.mkdtemp()) / "c.wav"; sf.write(str(tmp), y.astype(np.float32), sr, subtype="PCM_16")
        out = OUT / f"{name}.m4a"; subprocess.run(["afconvert", "-f", "m4af", "-d", "aac@32000", "-b", "48000", "-c", "1", str(tmp), str(out)], check=True)
        credits.append({"clip": name, "kind": kind, "species": species, "author": author, "licence": lic, "url": url, "file": fname, "from": a, "to": b, "loop": kind in LOOPS})
        print(name, f"{b - a:.1f}s", out.stat().st_size // 1024, "KB")
(OUT / "credits.json").write_text(json.dumps(credits, indent=1, ensure_ascii=False), encoding="utf-8")
