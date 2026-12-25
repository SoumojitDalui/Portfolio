#!/bin/sh
for r in 1 31 61 91 121; do python3 compose.py out out/ads $r $((r+29)) & done; wait
ls out/ads | sed 's/-[0-9]*\.jpg//' | sort | uniq -c; tar cf out/ads.tar -C out ads && scp -q -o BatchMode=yes out/ads.tar $CITY_PC:D:/claude-render/v3/out/ && ssh -o BatchMode=yes $CITY_PC 'cd /d D:\claude-render\v3\out && tar xf ads.tar && dir /b ads | find /c /v ""' 2>/dev/null; echo ADS-DONE
