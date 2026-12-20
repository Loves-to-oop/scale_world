# Regression checks

One file per program. Each one re-checks every bug that has ever been found in it, so a new fix cannot
quietly undo an old one. Run the whole file before any push; "it built" is not a check.

    /tmp/gvx.sh reg ~/Desktop/scale_world/melanoma.html tests/melanoma_regress.js /tmp/reg.txt 400000

It prints one line per check and ends with ALL CHECKS PASS or a count of failures.

## melanoma.html — what each check is there for

| Check | The bug it exists to catch |
|---|---|
| the light lock stands in YOUR room | mrFit took every wall in the house, so the lock could stand against a neighbouring room's wall, through your own |
| it is up against a wall | the lock standing out in the middle of the floor |
| the base is out through the lock's opening | the world was placed on the wrong side, so stepping out put the hall and shaft behind you |
| your room has an outside | in mixed reality your room is the module, and from the base there was nothing there but window frames in the air |
| the module shows only when outside / is hidden inside | the shell blocking your own room |
| the first cell is held in the cut face | it was seeded 16 cm inside the open shaft, so the whole colony grew out of mid-air |
| nothing stands between your eyes and the melanoma | the cell was grown behind the shaft wall, then behind the elevator's rack mast: drawn, but never visible |
| nothing is being rebuilt every frame | a mesh built inside the per-frame step: 1,009 stacked copies, 16,480 draw calls |
| no cell hangs in the open shaft | cells were allowed to bulge 46 cm out of the wall, five times their own radius |
| it can run on a Quest | 1.8M triangles and 16,480 calls in one view |
| no errors anywhere in the run | silent exceptions swallowed by the per-subsystem try/catch |

## melanoma_growth.js — how the tumour grows, against the literature

Runs 1,100 days of growth with no rendering and prints, every 100 days: cells drawn, cells at the junction, how deep the
front is, and where the top of the tumour is; then the thickening rate after invasion, against Liu et al. 2006
(median 0.12 mm a month for superficial spreading melanoma), and how many times the junction part shrank.
The junction part must never shrink — a real tumour thickens downward while the part in the epidermis stays.
The build before this had 0 cells left at the junction by day 1,100: the whole tumour slid down.
