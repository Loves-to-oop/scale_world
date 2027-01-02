#!/bin/sh
# Build the Boston 1706 people: bodies (MakeHuman, CC0, via MPFB), garments for January 1706 (bp_dress.py; evidence in ../DRESS_1706.md),
# skin weights, GLBs. The motion clips are London's (london_data/people/clips.glb): the bodies share MakeHuman's skeleton.
cd "$(dirname "$0")"; B=~/Applications/Blender.app/Contents/MacOS/Blender; R=/tmp/research/boston_people; mkdir -p $R
body() { $B -b --python lp_body.py -- "$1" 2>&1 | grep -E "HEIGHT|Traceback" -A3; }
# stature: New England men of the early 1700s about 172 cm, women about 160 (DRESS_1706.md 3.4)
body '{"name":"m1","gender":1,"age":0.5,"muscle":0.6,"weight":0.45,"height":0.5,"proxy":"male1591/male1591.proxy","skin":"middleage_caucasian_male/middleage_caucasian_male.mhmat","eyebrows":"eyebrow010/eyebrow010.mhclo","height_cm":172,"armdrop":52}'
body '{"name":"m2","gender":1,"age":0.8,"muscle":0.5,"weight":0.55,"height":0.45,"proxy":"male1591/male1591.proxy","skin":"old_caucasian_male/old_caucasian_male.mhmat","eyebrows":"eyebrow006/eyebrow006.mhclo","height_cm":168,"armdrop":52}'
body '{"name":"m3","gender":1,"age":0.35,"muscle":0.65,"weight":0.4,"height":0.5,"proxy":"male1591/male1591.proxy","skin":"young_african_male/young_african_male.mhmat","eyebrows":"eyebrow010/eyebrow010.mhclo","height_cm":171,"armdrop":52,"proportions":0.5}'
body '{"name":"f1","gender":0,"age":0.42,"muscle":0.5,"weight":0.45,"height":0.55,"proxy":"female1605/female1605.proxy","skin":"young_caucasian_female/young_caucasian_female.mhmat","eyebrows":"eyebrow001/eyebrow001.mhclo","height_cm":160,"armdrop":52}'
body '{"name":"f2","gender":0,"age":0.75,"muscle":0.45,"weight":0.58,"height":0.5,"proxy":"female1605/female1605.proxy","skin":"old_caucasian_female/old_caucasian_female.mhmat","eyebrows":"eyebrow002/eyebrow002.mhclo","height_cm":157,"armdrop":52}'
body '{"name":"f3","gender":0,"age":0.45,"muscle":0.55,"weight":0.45,"height":0.55,"proxy":"female1605/female1605.proxy","skin":"middleage_african_female/middleage_african_female.mhmat","eyebrows":"eyebrow001/eyebrow001.mhclo","height_cm":160,"armdrop":52}'
body '{"name":"b1","gender":1,"age":0.17,"muscle":0.5,"weight":0.4,"height":0.5,"proxy":"male1591/male1591.proxy","skin":"young_caucasian_male/young_caucasian_male.mhmat","eyebrows":"eyebrow001/eyebrow001.mhclo","height_cm":130,"armdrop":52}'
body '{"name":"g1","gender":0,"age":0.16,"muscle":0.5,"weight":0.4,"height":0.5,"proxy":"female1605/female1605.proxy","skin":"young_caucasian_female/young_caucasian_female.mhmat","eyebrows":"eyebrow001/eyebrow001.mhclo","height_cm":126,"armdrop":52}'
for p in m1:m m2:m m3:m f1:f f2:f f3:f b1:b g1:g; do n=${p%:*}; x=${p#*:}
  $B -b --python bp_dress.py -- $n $x 2>&1 | grep -E "Traceback" -A4
  $B -b --python lp_finish.py -- $n $x 2>&1 | grep -E "TRIS|Traceback" -A3
  $B -b --python lp_retarget.py -- $R/$n.blend $R/$n.glb 2>&1 | grep -E "GLB KB|Traceback" -A3
  cp $R/$n.glb ../$n.glb; echo "built $n"
done
