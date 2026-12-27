# glen1941_src: how glen1941_data.js is made

The 1941 map of Glen Carbon and Edwardsville is read off the USGS topographic maps nearest that date. The scripts expect the research
copies in `/tmp/research/glen1940/` (maps from the USGS Historical Topographic Map Collection, via the TNM API) and are run from a working
folder holding `common.py`. Run them in this order:

1. `mosaic.py`: reprojects the sheets (NAD27 polyconic) to one plate-carrée image at 2.5 m a pixel, 38.728-38.826 N, 90.04-89.935 W:
   Edwardsville 1950 (air photos 1945) and Wood River 1948 north of 38.75 N; Collinsville 1937 and Monks Mound 1935 south of it.
2. `osm_merge.py`: today's OpenStreetMap roads and buildings (ODbL) from `glencarbon_data.js` and, beyond 7 km, from `edwardsville_data.js`.
3. `roads.py` and `keep.py`: each of today's roads is kept only where the map prints a road symbol under it (short gaps under lettering are
   bridged). `common.py` holds the registration shift fitted to the main roads.
4. `redroads.py`: the main highways, traced from the maps' red road fill (thin red section lines are dropped).
5. `features.py`: building squares (solid = dwelling, open = barn or other building; squares inside words are dropped), the built-up
   tint, woods and ponds.
6. `rails.py`: today's railways and the trails on old railway beds, kept where the map shows track.
7. `build41.py`: joins the traced highway pieces into one network (with a few stretches traced by hand where a shield, the railways at
   Peters or the join between map sheets hides the road), then writes `glen1941_data.js`.

The sounds are made by `glen1941_data/sounds/make_sounds.py`, and the credits are in `glen1941_data/*/credits.json` / `CREDITS.json`.
The 1941 ISGS air-photo scans were used only to check the maps. They are not copied into anything here.
