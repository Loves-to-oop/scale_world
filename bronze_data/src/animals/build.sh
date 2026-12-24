#!/bin/zsh
# usage: build.sh animal ratio
cd /tmp/research/bronze/animals
n=$1; r=$2
~/Applications/Blender.app/Contents/MacOS/Blender -b -P process.py -- $n 2>&1 | grep -E "RESULT|Error|Traceback|line [0-9]"
cd work
gt(){ npx -y @gltf-transform/cli@4 "$@" >/dev/null 2>&1 || echo "gt fail $1"; }
gt prune ${n}_stage1.glb ${n}_p.glb
if [ "$r" != "1" ]; then gt simplify ${n}_p.glb ${n}_s.glb --ratio $r --error 0.02; else cp ${n}_p.glb ${n}_s.glb; fi
gt webp ${n}_s.glb ${n}_w.glb --quality 85
ls -la ${n}_w.glb
