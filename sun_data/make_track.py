# The Sun's life from the MIST 1.0 Msun track (MIST v1.2, [Fe/H] = 0, no rotation; Choi et al. 2016, Dotter 2016; MESA, Paxton et al.),
# written as compact JSON for sun.js. After the track ends (the white dwarf at 47,600 K), the cooling is continued approximately, from
# the cooling ages of white dwarf models of about this mass (Bergeron et al., DA, ~0.55 Msun) and the radius of a cold 0.54 Msun C/O
# white dwarf (Eggleton's mass-radius relation); those points are flagged.
import json, math
import numpy as np
d = np.loadtxt("00100M.track.eep", comments="#")
col = dict(age=0, M=1, he=3, co=4, lL=6, lLH=8, lLHe=9, lT=11, lR=13, lTc=45, lRc=46, deg=47, Xc=51, Yc=52, Cc=53, Oc=55, ph=76)
rows = []
for r in d:
    rows.append([float(f"{r[col['age']]:.6g}")] + [round(float(r[col[k]]), 4) for k in ["M", "he", "co", "lL", "lLH", "lLHe", "lT", "lR", "lTc", "lRc", "deg", "Xc", "Yc", "Cc", "Oc"]] + [int(r[col["ph"]]), 0])
# Eggleton's zero-temperature mass-radius relation (Verbunt & Rappaport 1988), Rsun
def egg(m, mch=1.44, mp=0.00057):
    return 0.0114 * math.sqrt(max(1e-9, (m / mch) ** (-2 / 3) - (m / mch) ** (2 / 3))) * (1 + 3.5 * (m / mp) ** (-2 / 3) + (mp / m)) ** (-2 / 3)
last = rows[-1]; t0 = last[0]; Mwd = last[1]; R0 = 10 ** last[8]; Rf = egg(Mwd)   # columns: 0 age, 1 M, 2 he, 3 co, 4 lL, 5 lLH, 6 lLHe, 7 lT, 8 lR, 9 lTc, 10 lRc, 11 deg, 12 Xc, 13 Yc, 14 Cc, 15 Oc, 16 ph, 17 ext
# cooling: Teff against cooling age (yr), white dwarf models of ~0.55 Msun (approximate)
cool = [(47600, 2.5e6), (40000, 3.5e6), (30000, 9e6), (20000, 6e7), (15000, 1.6e8), (12000, 3.2e8), (10000, 5.6e8), (8000, 1.0e9), (6000, 2.0e9), (5000, 4.0e9), (4000, 9.0e9)]
tc0 = cool[0][1]
for T, ta in cool[1:]:
    age = t0 + (ta - tc0); f = math.log10(ta / tc0) / math.log10(cool[-1][1] / tc0); R = Rf + (R0 - Rf) * math.exp(-8 * f)
    L = R ** 2 * (T / 5772) ** 4
    rows.append([float(f"{age:.6g}"), round(Mwd, 4), last[2], last[3], round(math.log10(L), 4), -9, -9, round(math.log10(T), 4), round(math.log10(R), 4), round(last[9] + (2 / 7) * (math.log10(L) - last[4]), 4),   # Mestel: central temperature ~ L^(2/7)
                 round(last[10] + 0.15 * f, 4), last[11], last[12], 0, last[14], last[15], 9, 1])
cols = ["age", "M", "he", "co", "lL", "lLH", "lLHe", "lT", "lR", "lTc", "lRc", "deg", "Xc", "Yc", "Cc", "Oc", "ph", "ext"]
eeps = [1, 202, 353, 454, 605, 631, 707, 808, 1409, 1710]
open("sun_track.js", "w").write("// the Sun's life: MIST v1.2 1.0 Msun track (Choi et al. 2016); last rows (ext = 1) approximate white-dwarf cooling; see sun_data/make_track.py\nconst TRACK_COLS = " + json.dumps(cols) + ";\nconst TRACK_EEPS = " + json.dumps(eeps) + ";\nconst TRACK = " + json.dumps(rows, separators=(",", ":")) + ";\nconst WD_R_COLD = " + str(round(Rf, 5)) + ";\n")
print(len(rows), "rows; cold WD radius", Rf, "Rsun =", Rf * 109.1, "Earth radii; Eggleton R(1.018) =", egg(1.018))
