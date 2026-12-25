#!/bin/sh
# Build the London people: bodies (MakeHuman, CC0), garments for 1066 and 1285, skin weights, motion capture (CMU, cgspeed BVH), GLBs.
# Needs Blender with the MPFB extension, and the CMU BVH clips in /tmp/research/bronze/mocap (82_11 walk, 77_02 stand).
cd "$(dirname "$0")"; B=~/Applications/Blender.app/Contents/MacOS/Blender; R=/tmp/research/london_people; M=/tmp/research/bronze/mocap; mkdir -p $R
body() { $B -b --python lp_body.py -- "$2" 2>&1 | grep -E "HEIGHT|Traceback" -A3; }
# stature: Roberts & Cox 2003 (early medieval men ~172 cm, women ~161; later medieval 171 / 159): one body serves both dates
body m1 '{"name":"m1","gender":1,"age":0.5,"muscle":0.6,"weight":0.45,"height":0.45,"proxy":"male1591/male1591.proxy","skin":"middleage_caucasian_male/middleage_caucasian_male.mhmat","eyebrows":"eyebrow010/eyebrow010.mhclo","height_cm":171,"armdrop":52}'
body m2 '{"name":"m2","gender":1,"age":0.78,"muscle":0.5,"weight":0.62,"height":0.4,"proxy":"male1591/male1591.proxy","skin":"old_caucasian_male/old_caucasian_male.mhmat","eyebrows":"eyebrow006/eyebrow006.mhclo","height_cm":168,"armdrop":52}'
body f1 '{"name":"f1","gender":0,"age":0.45,"muscle":0.5,"weight":0.45,"height":0.62,"proxy":"female1605/female1605.proxy","skin":"young_caucasian_female/young_caucasian_female.mhmat","eyebrows":"eyebrow001/eyebrow001.mhclo","height_cm":160,"armdrop":52}'
body f2 '{"name":"f2","gender":0,"age":0.72,"muscle":0.45,"weight":0.58,"height":0.55,"proxy":"female1605/female1605.proxy","skin":"old_caucasian_female/old_caucasian_female.mhmat","eyebrows":"eyebrow002/eyebrow002.mhclo","height_cm":157,"armdrop":52}'
body b1 '{"name":"b1","gender":1,"age":0.16,"muscle":0.5,"weight":0.4,"height":0.5,"proxy":"male1591/male1591.proxy","skin":"young_caucasian_male/young_caucasian_male.mhmat","eyebrows":"eyebrow001/eyebrow001.mhclo","height_cm":128,"armdrop":52}'
body g1 '{"name":"g1","gender":0,"age":0.16,"muscle":0.5,"weight":0.4,"height":0.5,"proxy":"female1605/female1605.proxy","skin":"young_caucasian_female/young_caucasian_female.mhmat","eyebrows":"eyebrow001/eyebrow001.mhclo","hair":"braid01/braid01.mhclo","height_cm":126,"armdrop":52}'
for p in m1:m m2:m f1:f f2:f b1:b g1:g; do n=${p%:*}; x=${p#*:}
  $B -b --python lp_dress.py -- $n $x 2>&1 | grep -E "Traceback" -A4
  $B -b --python lp_finish.py -- $n $x 2>&1 | grep -E "TRIS|Traceback" -A3
  $B -b --python lp_retarget.py -- $R/$n.blend $R/$n.glb walk:$M/82_11.bvh:2.2:0:1 stand:$M/77_02.bvh:1:0:0 2>&1 | grep -E "GLB KB|Traceback" -A3
  cp $R/$n.glb ../$n.glb; echo "built $n"
done
