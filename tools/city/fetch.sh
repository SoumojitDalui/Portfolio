# fetch.sh <tag> <fps>: wait for the PC to finish a loop, bring it here, make a clip. Survives this laptop dozing off.
H=${CITY_PC:?set CITY_PC to user@address}; O="-o BatchMode=yes -o ConnectTimeout=15 -o ServerAliveInterval=5 -o ServerAliveCountMax=3"
until ssh $O $H "type D:\\claude-render\\v3\\out\\loop-$1.log" 2>/dev/null | tee out/loop-$1.log | grep -q LOOP-DONE; do sleep 20; done; tail -8 out/loop-$1.log
want=$(ssh $O $H "powershell -NoProfile -Command (Get-Item D:\\claude-render\\v3\\out\\clip-$1.tar).Length" 2>/dev/null | tr -dc 0-9)
until [ -n "$want" ] && [ "$(stat -f %z out/clip-$1.tar 2>/dev/null)" = "$want" ]; do scp -q $O $H:D:/claude-render/v3/out/clip-$1.tar out/ 2>/dev/null; [ -z "$want" ] && want=$(ssh $O $H "powershell -NoProfile -Command (Get-Item D:\\claude-render\\v3\\out\\clip-$1.tar).Length" 2>/dev/null | tr -dc 0-9); sleep 3; done
tar -xf out/clip-$1.tar -C out/ && ls out/clip-$1 | wc -l
ffmpeg -v error -y -framerate $2 -pattern_type glob -i "out/clip-$1/*.jpg" -c:v libx264 -crf 17 -preset medium -pix_fmt yuv420p -movflags +faststart out/$1.mp4 && ls -la out/$1.mp4
