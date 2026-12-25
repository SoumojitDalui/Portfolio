# go.sh <python file and arguments>: start a job on the PC and prove that it runs
H=${CITY_PC:?set CITY_PC to user@address}; O="-o BatchMode=yes -o ConnectTimeout=8 -o ServerAliveInterval=4 -o ServerAliveCountMax=3"
for t in 1 2 3 4 5; do ssh $O $H "powershell -NoProfile -ExecutionPolicy Bypass -File D:\\claude-render\\v3\\jobs.ps1" 2>/dev/null | grep -F "$*" && echo "running" && exit 0; ssh $O $H "powershell -NoProfile -ExecutionPolicy Bypass -File D:\\claude-render\\v3\\run.ps1 $*" 2>/dev/null | grep started; sleep 2; done; echo "NOT RUNNING"; exit 1
