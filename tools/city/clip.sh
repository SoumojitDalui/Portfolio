#!/bin/sh
# clip.sh <view> <width> <samples> <first> <last> <name> [haze] : a run of frames, split over both cards
H=${CITY_PC:?set CITY_PC to user@address of the render PC}; V=$1; A=$4; Z=$5; M=$(((A+Z)/2)); B='"C:\Program Files\Blender Foundation\Blender 5.2\blender.exe"'; P='"C:\Program Files\Blender Foundation\Blender 5.2\5.2\python\bin\python.exe"'
ssh -o BatchMode=yes $H "cd /d D:\\claude-render\\v3\\out && del /q raw-$V-???.exr rawst-$V-???.exr 2>nul & rmdir /s /q clip-$6 2>nul & exit 0" 2>/dev/null
for g in 0 1; do [ $g = 0 ] && R=$A-$M || R=$((M+1))-$Z; ssh -o BatchMode=yes $H "cd /d D:\\claude-render\\v3 && set WALL=344&& set STEAMDIR=${STEAMDIR:-steam-f}&& set CUDA_VISIBLE_DEVICES=$g&& $B -b --factory-startup --python-exit-code 3 --python city.py -- $V $2 $3 $R" 2>&1 | grep --line-buffered -E "rendered .*[05][^0-9]*$|rror:|Traceback|File \"" | grep --line-buffered -vE "HIP|openssh" | sed "s/^/card $g: /" & done; wait
ssh -o BatchMode=yes $H "cd /d D:\\claude-render\\v3 && $P gradeall.py $V $6 ${7:-1} && cd out && tar cf clip-$6.tar clip-$6" 2>&1 | grep graded
mkdir -p clips && scp -q -o BatchMode=yes $H:D:/claude-render/v3/out/clip-$6.tar clips/ && rm -rf clips/clip-$6 && tar xf clips/clip-$6.tar -C clips && ls clips/clip-$6 | wc -l && echo CLIP-DONE
