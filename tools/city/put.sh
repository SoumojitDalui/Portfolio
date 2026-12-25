# put.sh <files>: copy to the PC and prove that every file arrived whole
H=${CITY_PC:?set CITY_PC to user@address}; O="-o BatchMode=yes -o ConnectTimeout=8 -o ServerAliveInterval=4 -o ServerAliveCountMax=3"
for t in 1 2 3 4 5; do scp -q $O "$@" $H:D:/claude-render/v3/ 2>/dev/null; ok=1
 L=$(ssh $O $H "powershell -NoProfile -Command \"Set-Location D:\\claude-render\\v3; Get-FileHash -Algorithm MD5 $(echo "$@" | tr ' ' ',') | ForEach-Object { \$_.Hash.ToLower() }\"" 2>/dev/null | tr -d '\r')
 for f in "$@"; do echo "$L" | grep -q "$(md5 -q $f)" || ok=0; done; [ $ok = 1 ] && echo "all $# files verified (try $t)" && exit 0; sleep 2; done; echo "COPY FAILED"; exit 1
