#!/bin/sh
cd /tmp/research/bronze/villager; B=~/Applications/Blender.app/Contents/MacOS/Blender
$B --background --python v1_clothes.py 2>&1 | grep -E "DONE|Traceback" -A3
$B --background --python v1_finish.py 2>&1 | grep -E "TRIS|Traceback" -A3
$B --background --python retarget.py -- villager.blend /tmp/research/bronze/villager/villager_anim.glb walk:/tmp/research/bronze/mocap/82_11.bvh:2.2:0:1 stand:/tmp/research/bronze/mocap/77_02.bvh:1:0:0 2>&1 | grep -E "GLB|LOOP|Traceback" -A3
