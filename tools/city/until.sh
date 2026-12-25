# until.sh <log> <word> [seconds, 50]: wait for a word in a log on the PC, give up after a while and show the end of it
H=${CITY_PC:?set CITY_PC to user@address}; O="-o BatchMode=yes -o ConnectTimeout=8 -o ServerAliveInterval=4 -o ServerAliveCountMax=3"; end=$(($(date +%s)+${3:-50}))
while :; do x=$(ssh $O $H "type D:\\claude-render\\v3\\out\\$1" 2>out/until.err | tr -d '\r') || echo "no answer: $(tail -1 out/until.err)"; echo "$x" | grep -q "$2" && break; [ $(date +%s) -ge $end ] && echo "(not yet)" && break; sleep 4; done; echo "$x" | tail -${4:-8}
