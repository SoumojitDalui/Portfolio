#!/bin/sh
# full-size shadow, then lay it over the visuals
H=${CITY_PC:?set CITY_PC to user@address of the render PC}; P='"C:\Program Files\Blender Foundation\Blender 5.2\5.2\python\bin\python.exe"'
CARD=0 ./pcb.sh dj.py D:/claude-render/rb D:/claude-render/v3/out draw 1-172 1440 | grep -E "^\[|rror" & CARD=1 ./pcb.sh dj.py D:/claude-render/rb D:/claude-render/v3/out draw 173-344 1440 | grep -E "^\[|rror" & wait
ssh -o BatchMode=yes $H "cd /d D:\\claude-render\\v3 && $P visuals.py out/led out/matte 0 344 1 1440" 2>&1 | grep -E "^wall|rror"
