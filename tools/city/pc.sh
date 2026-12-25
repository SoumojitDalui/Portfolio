#!/bin/sh
# pc.sh <card> <view> <width> <samples> <name> [haze] [frame] : one still from the PC
H=${CITY_PC:?set CITY_PC to user@address of the render PC}; V=$2; B='"C:\Program Files\Blender Foundation\Blender 5.2\blender.exe"'; P='"C:\Program Files\Blender Foundation\Blender 5.2\5.2\python\bin\python.exe"'
ssh -o BatchMode=yes -o ConnectTimeout=8 $H "cd /d D:\\claude-render\\v3 && (if exist out\\raw-$V.exr del out\\raw-$V.exr) && set WALL=${WALL:-0}&& set CUDA_VISIBLE_DEVICES=$1&& $B -b --factory-startup --python-exit-code 3 --python city.py -- $V $3 $4 ${7:-60} && $P grade.py out/raw-$V.exr out/$5.jpg ${6:-1}" 2>&1 | grep --line-buffered -E "^\[|graded|Error|rror:|Traceback|File \"" | grep -vE 'WARNING HIP|openssh' | sed "s/^/$V: /"
scp -q -o BatchMode=yes $H:D:/claude-render/v3/out/$5.jpg out/$5.jpg && echo "$V: saved $5"
