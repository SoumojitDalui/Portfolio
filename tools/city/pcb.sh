#!/bin/sh
# pcb.sh <script.py> args... : run a Blender script on the PC
H=${CITY_PC:?set CITY_PC to user@address of the render PC}; s=$1; shift; ssh -o BatchMode=yes -o ConnectTimeout=8 $H "cd /d D:\\claude-render\\v3 && set CUDA_VISIBLE_DEVICES=${CARD:-0}&& \"C:\\Program Files\\Blender Foundation\\Blender 5.2\\blender.exe\" -b --factory-startup --python-exit-code 3 --python $s -- $*" 2>&1 | grep --line-buffered -vE "^\*\*|^Blender 5|^$|quit|WARNING.*post|store now|upgraded|openssh.com|Fra:|Warning:"
