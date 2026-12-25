import subprocess as sp,sys
for a in sys.argv[1:]: sp.run([sys.executable,'regrade.py',*a.split(':')])
