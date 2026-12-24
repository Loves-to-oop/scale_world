# make_sounds.py -- ambient loops for the Cambrian world (518 Ma: bare land, no plants, no land animals, no birds/insects/frogs).
# Downloads the Freesound HQ preview MP3s (public, no login), cuts the chosen section, mixes to mono, filters, crossfades the
# ends so the clip loops seamlessly, normalises (~-18 LUFS, peak <= 0.9) and encodes AAC .m4a with macOS afconvert.
# Every source was licence-checked on its Freesound page: only CC0 or CC BY 4.0 (no NC / ND). Credits -> ../sounds/credits.json
# Each output segment is also re-screened for unwanted sounds (see screen()); results are appended to the credits notes.
# Run: /tmp/pyenv/bin/python make_sounds.py      (needs numpy, scipy, soundfile; macOS afconvert; curl)
import os, json, subprocess, numpy as np, soundfile as sf
from scipy import signal, ndimage

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.normpath(os.path.join(HERE, "../sounds")) + "/"
CACHE = "/tmp/cambrian_sound_cache/"; os.makedirs(CACHE, exist_ok=True); os.makedirs(OUT, exist_ok=True)
UA = "ScaleWorldResearch/1.0 (educational project)"   # generic UA, no personal data
SR = 44100

# clip, freesound id, preview url, start s, length s, (highpass Hz, lowpass Hz), title, author, licence, notes
CLIPS = [
 ("surf", 572030, "https://cdn.freesound.org/previews/572/572030_1648170-hq.mp3", 20, 60, (80, None),
  "SandBeach NightAmbience NL Dishoek 01 170506_1131.wav", "klankbeeld (Freesound)", "CC BY 4.0",
  "Calm 50 cm waves on a sandy North Sea beach, 50 m away, 10 pm; author tags it 'NoPeople', 'CLEAN RECORDING'. "
  "A weak steady 48 Hz line (~9 dB above floor, probably distant shipping/industry) is strongly attenuated by the 80 Hz high-pass (below what Quest speakers reproduce anyway)."),
 ("wind", 575453, "https://cdn.freesound.org/previews/575/575453_97550-hq.mp3", 2, 60, (50, None),
  "Badlands, wind, slow, open barren landscape, near stream, ALBERTA, 100315.mp3", "TRP (Freesound)", "CC0 1.0",
  "Wind in an open, barren semi-desert (Alberta badlands); gusty, no vegetation rustle (very little energy above 3 kHz). "
  "Only the first ~62 s are used: from ~62 s on a varying 170-250 Hz tone (wind howl or distant engine) appears and is excluded. The weak 8 kHz line reported below sits at a very low absolute level (recorder artefact)."),
 ("rain", 326441, "https://cdn.freesound.org/previews/326/326441_4415905-hq.mp3", 10, 50, (40, None),
  "Sade kalliolle ja veteen / Rain, constant rain on the rock and on the surface of the water, a close sound", "Yle Arkisto (Finnish Broadcasting Company, Freesound)", "CC BY 4.0",
  "Steady rain on bare rock and water, close (Lohja, Finland, Sept 1997). Level steady within +-1.5 dB across the file."),
 ("storm", 827218, "https://cdn.freesound.org/previews/827/827218_9900733-hq.mp3", 2, 50, (35, None),
  "Heavy rain in the mountains", "rozhkovkirill (Freesound)", "CC0 1.0",
  "Heavy overnight rain with low distant thunder rumbles (Dombay, Caucasus mountains). Rain surface not stated."),
 ("thunder", 717890, "https://cdn.freesound.org/previews/717/717890_97550-hq.mp3", 0.5, 27, (25, None),
  "230823 Thunder, dry distant rolling, R-07 EM272s, Stratford 12pm", "TRP (Freesound)", "CC0 1.0",
  "Dry (no rain) distant rolling thunder: one long roll ~2-20 s and its decay. One-shot (not looped), 4 s fade-out. "
  "Recorded in a town (Stratford, Ontario) but the section has no detectable tonal, click or traffic-like content; almost no energy above 2.5 kHz."),
 ("stream", 833142, "https://cdn.freesound.org/previews/833/833142_18055588-hq.mp3", 5, 50, (40, None),
  "Clean cold babbling brook", "gregwht (Freesound)", "CC BY 4.0",
  "Shallow babbling brook, bubbling/gurgling foreground, recorded in snow-covered winter landscape near Gatineau Park, Quebec "
  "(Jan 2018) - winter, so no insects/frogs and no leaf rustle. Not a braided gravel river as such, but shallow water over stones."),
 ("under", 249551, "https://cdn.freesound.org/previews/249/249551_1648170-hq.mp3", 5, 60, (30, 4500),
  "waves underwater 140810_0358.wav", "klankbeeld (Freesound)", "CC BY 4.0",
  "Two Aquarian H2a hydrophones under waves in 30 cm of water off a sandy beach (Netherlands). Low-passed at 4.5 kHz to "
  "sound muffled and to remove a faint 7.6-8.6 kHz electronic line comb. No whale/dolphin/fish/shrimp/boat/breathing content found."),
 ("lap", 352356, "https://cdn.freesound.org/previews/352/352356_2309965-hq.mp3", 5, 52, (60, None),
  "Gentle small waves lapping on shore.wav", "Alex_hears_things (Freesound)", "CC0 1.0",
  "Very close-mic recording of small waves lapping onto a sandy shore. Section chosen before a louder splash at ~110 s."),
]

def fetch(fid, url):
    p = f"{CACHE}fs{fid}.mp3"
    if not os.path.exists(p) or os.path.getsize(p) < 100000:   # previews are 128 kbps: 2.5 MB covers ~160 s, enough for every cut
        subprocess.run(["curl", "-s", "-f", "-A", UA, "-r", "0-2500000", "--max-time", "900", "-o", p, url], check=True)
    return p

def decode(p):
    wav = CACHE + "_dec.wav"; subprocess.run(["afconvert", "-f", "WAVE", "-d", f"LEI16@{SR}", p, wav], check=True)
    x, sr = sf.read(wav); return (x.mean(axis=1) if x.ndim > 1 else x), sr

def kweight_lufs(x, sr):   # ITU-R BS.1770 K-weighting + gated integrated loudness (mono)
    def shelf(G=3.99984385397, Q=0.7071752369554193, fc=1681.9744509555319):
        A = 10 ** (G / 40); w = 2 * np.pi * fc / sr; a = np.sin(w) / (2 * Q); c = np.cos(w); s = 2 * np.sqrt(A) * a
        return [A * ((A + 1) + (A - 1) * c + s), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - s)], \
               [(A + 1) - (A - 1) * c + s, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - s]
    def hp(Q=0.5003270373253953, fc=38.13547087613982):
        w = 2 * np.pi * fc / sr; a = np.sin(w) / (2 * Q); c = np.cos(w)
        return [(1 + c) / 2, -(1 + c), (1 + c) / 2], [1 + a, -2 * c, 1 - a]
    y = signal.lfilter(*shelf(), x); y = signal.lfilter(*hp(), y)
    n, h = int(0.4 * sr), int(0.1 * sr); z = np.array([np.mean(y[i:i + n] ** 2) for i in range(0, len(y) - n + 1, h)])
    l = -0.691 + 10 * np.log10(z + 1e-20); z = z[l > -70]
    rel = -0.691 + 10 * np.log10(z.mean()) - 10; l = -0.691 + 10 * np.log10(z + 1e-20)
    return -0.691 + 10 * np.log10(z[l > rel].mean())

def screen(x, sr):
    """Unwanted-sound screen. tonal: narrowband peaks persisting >=~0.1 s that stand >=14 dB above the (whitened) local spectrum
    - bird song/calls, insects, frogs, whistles in 1.5-9 kHz; voices' harmonics, engines, horns in 150-1500 Hz.
    clicks: impulsive >3 kHz transients (snapping-shrimp crackle, handling). hum: strongest stationary spectral line."""
    x = signal.resample_poly(x, 32000, sr); sr = 32000
    def tonal(lo, hi):
        f, t, S = signal.stft(x, sr, nperseg=1024, noverlap=768); P = np.abs(S) ** 2 + 1e-14
        b = (f >= lo) & (f <= hi); Ps = ndimage.uniform_filter1d(P[b], 3, axis=1); Ps = Ps / np.median(Ps, axis=1, keepdims=True)
        R = 10 * np.log10(Ps / ndimage.median_filter(Ps, size=(41, 1), mode="nearest"))
        hot = ndimage.maximum_filter1d((R > 14).astype(np.uint8), 3, axis=0) > 0
        run = ndimage.binary_opening(hot, structure=np.ones((1, 4))).any(axis=0); lab, _ = ndimage.label(run)
        return sum(1 for sl in ndimage.find_objects(lab) if t[sl[0]][-1] - t[sl[0]][0] >= 0.1)
    bb, ab = signal.butter(4, 3000, "high", fs=sr); y = np.abs(signal.filtfilt(bb, ab, x))
    env = ndimage.maximum_filter1d(y, 64)[::64]; bg = ndimage.median_filter(env, 501)
    clk = ((env > 6 * bg) & (env == ndimage.maximum_filter1d(env, 5))).sum() / (len(x) / sr)
    f, P = signal.welch(x, sr, nperseg=16384); m = (f >= 40) & (f <= 9000); L = 10 * np.log10(P[m] + 1e-20)
    prom = L - ndimage.median_filter(L, 61, mode="nearest"); j = prom.argmax()
    return f"auto-screen of the used section: {tonal(1500, 9000)} tonal events 1.5-9 kHz (bird/insect/frog test), " \
           f"{tonal(150, 1500)} tonal events 150-1500 Hz (voice/engine test), {clk:.1f} impulsive clicks/s >3 kHz (shrimp test), " \
           f"strongest stationary line {int(f[m][j])} Hz at {prom[j]:.1f} dB above floor."

cred, total = [], 0
for name, fid, url, start, dur, (hpf, lpf), title, author, lic, notes in CLIPS:
    x, sr = decode(fetch(fid, url))
    loop = name != "thunder"; X = int(2.0 * sr) if loop else 0
    seg = x[int(start * sr):int((start + dur) * sr) + X].copy()
    if hpf: seg = signal.sosfiltfilt(signal.butter(2, hpf, "high", fs=sr, output="sos"), seg)
    if lpf: seg = signal.sosfiltfilt(signal.butter(4, lpf, "low", fs=sr, output="sos"), seg)
    scr = screen(seg, sr)
    if loop:   # equal-power crossfade: the tail beyond the loop length is blended into the head, so end -> start is continuous
        L = len(seg) - X; th = np.linspace(0, np.pi / 2, X); out = seg[:L].copy()
        out[:X] = seg[:X] * np.sin(th) + seg[L:] * np.cos(th)
    else:
        out = seg; fi, fo = int(0.05 * sr), int(4 * sr)
        out[:fi] *= np.linspace(0, 1, fi); out[-fo:] *= np.cos(np.linspace(0, np.pi / 2, fo)) ** 2
    out = out - out.mean()
    # gain to -18 LUFS, but allow at most 6 dB of peak limiting (smooth zero-latency-offline limiter) to reach it
    g = min(10 ** ((-18 - kweight_lufs(out, sr)) / 20), 2.0 * 0.9 / np.abs(out).max()); out *= g
    env = ndimage.gaussian_filter1d(ndimage.maximum_filter1d(np.abs(out), int(0.01 * sr)), 0.004 * sr)
    out *= np.minimum(1.0, 0.9 / np.maximum(env, 1e-9)); out *= min(1.0, 0.9 / np.abs(out).max())
    wav = f"{CACHE}_{name}.wav"; sf.write(wav, out.astype(np.float32), sr, subtype="PCM_16")
    m4a = OUT + name + ".m4a"
    subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "64000", wav, m4a], check=True)
    lufs = kweight_lufs(out, sr); kb = os.path.getsize(m4a) / 1024; total += kb
    cred.append({"clip": name, "title": title, "author": author, "licence": lic, "url": f"https://freesound.org/s/{fid}/",
                 "notes": f"{notes} Used {start}-{start + dur} s of the Freesound HQ preview, mono; {scr} Output {len(out) / sr:.1f} s, "
                          f"{lufs:.1f} LUFS, peak {np.abs(out).max():.2f}" + ("; seamless loop (2 s equal-power crossfade)." if loop else "; one-shot.")})
    print(f"{name:8s} {len(out) / sr:5.1f} s {lufs:6.1f} LUFS peak {np.abs(out).max():.2f} {kb:5.0f} KB  {lic:10s} {author}\n          {scr}")
json.dump(cred, open(OUT + "credits.json", "w"), indent=1, ensure_ascii=False)
print(f"total {total:.0f} KB")
