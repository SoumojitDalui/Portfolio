#!/bin/sh
# looks.sh <card> <views,comma> <frames-dash> <width> <samples> <tag> : one scene load, several stills
H=${CITY_PC:?set CITY_PC to user@address of the render PC}; B='"C:\Program Files\Blender Foundation\Blender 5.2\blender.exe"'; P='"C:\Program Files\Blender Foundation\Blender 5.2\5.2\python\bin\python.exe"'; D=""; G=""
for v in $(echo $2 | tr , ' '); do D="$D (if exist out\\raw-$v.exr del out\\raw-$v.exr) & (if exist out\\rawst-$v.exr del out\\rawst-$v.exr) &"; k=1; case $v in club|carts|steam|corner) k=.5;; esac; G="$G && $P grade.py out/raw-$v.exr out/$6-$v.jpg $k"; done
ssh -o BatchMode=yes $H "cd /d D:\\claude-render\\v3 && $D set WALL=344&& set STEAMDIR=${STEAMDIR:-steam-f}&& set CUDA_VISIBLE_DEVICES=$1&& $B -b --factory-startup --python-exit-code 3 --python city.py -- $2 $4 $5 $3 $G" 2>&1 | grep --line-buffered -E "^\[|graded|Error|rror:|Traceback|File \"" | grep --line-buffered -vE "HIP|openssh"
for v in $(echo $2 | tr , ' '); do scp -q -o BatchMode=yes $H:D:/claude-render/v3/out/$6-$v.jpg out/ && echo "saved $6-$v"; done; echo LOOKS-DONE
