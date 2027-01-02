# boston1706_src: how boston1706_data.js is made

The research copies are expected in `/tmp/research/boston1706/town/` (maps, shorelines and the printed sources, listed with their licences in
`sources_register.csv` there). All positions are metres east (x) and south (z) of the Old South meetinghouse, 42.35717 N, 71.05840 W (`common_b.py`).

1. `tps.py` with `gcps.json`: John Bonner's plan of 1722 (NYPL scan, public domain) is put on today's map by a thin-plate spline through 14 points
   read by hand on the plan and on today's street junctions (`modern_junctions.json`, from OpenStreetMap, ODbL). `localfit.py` is an automatic
   registration that was tried and failed (it is kept to show why hand-read points were used).
2. `terrain.py`: today's elevations (USGS 3DEP, via the AWS terrain tiles) inside the 1630 shoreline (Leventhal Map & Education Center, public
   domain), with the hills later cut down (Beacon Hill's three summits, Fort Hill, Copp's Hill) raised again to their recorded heights.
3. `streets41.py`: the streets named by the selectmen in May 1708 (Record Commissioners vol. 8), on today's OpenStreetMap lines where they survive,
   traced off Bonner where they are lost; the Mill Creek.
4. `houses.py`: houses where Bonner's ink shows them along each street, thinned to the smaller town of 1706.
5. `build_data.py`: writes `boston1706_data.js`.

The people are made in `boston1706_data/people/src` (`run_all.sh`: MakeHuman bodies in Blender with MPFB, dressed by `bp_dress.py` after
`boston1706_data/people/DRESS_1706.md`), the sounds by `boston1706_data/sounds/make_sounds.py`.
