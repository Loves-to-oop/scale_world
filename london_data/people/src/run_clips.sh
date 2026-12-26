#!/bin/sh
# The movements (CMU motion capture, cgspeed BVH conversion), retargeted once onto m1 and shared by every body (london_people.js re-bases them).
# BVHs from the una-dinosauria/cmu-mocap mirror of the cgspeed release into /tmp/research/london_people/mocap (82_11 and 80_71, chopping wood, from /tmp/research/bronze/mocap).
cd "$(dirname "$0")"; B=~/Applications/Blender.app/Contents/MacOS/Blender; R=/tmp/research/london_people; M=$R/mocap
$B -b --python lp_clips.py -- $R/m1.blend $R/clips.glb \
  walk:/tmp/research/bronze/mocap/82_11.bvh:2.2:0:inplace slowwalk:$M/91_10.bvh:4:22:inplace:1.2-2.2 \
  idle1:$M/113_21.bvh:1:11:loop idle2:$M/111_28.bvh:1.2:15.5:loop idle3:$M/82_08.bvh:1:8.5:loop talk:$M/18_08.bvh:1.5:16.5:loop \
  bow:$M/113_02.bvh:0.8:3.6:once hammer:$M/62_07.bvh:2:8.5:loop sweep:$M/80_61.bvh:1:8.5:loop rake:$M/79_87.bvh:1.3:6.2:loop \
  sit:$M/75_17.bvh:1.4:2.6:loop kneel:$M/23_03.bvh:1.6:4.3:loop wave:$M/111_37.bvh:0.8:2.6:once baby:$M/79_89.bvh:1:7.3:loop chop:/tmp/research/bronze/mocap/80_71.bvh:4.4:7.2:loop 2>&1 | grep -E "CLIP|TRAVEL|GLB KB|Traceback" -A3
cp $R/clips.glb ../clips.glb
