"""Dusk, then day, each a whole loop, one after the other on both cards."""
import subprocess as sp,sys
for tag,t in(('dusk','dusk'),('day','day')): sp.run([sys.executable,'loop.py',tag,'1','688','256:.005',sys.argv[1],sys.argv[2],sys.argv[3],t],stdin=sp.DEVNULL)
