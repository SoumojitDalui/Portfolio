# encode.sh <folder of numbered frames> <name> <folder>: the film for the site, large and small.
# Below the street (1080 rows) comes a strip of 168: 8 empty rows, the flying cars' mask (rows 148 to 452 at half height), 8 empty rows.
C="-colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart -an"; X="out_color_matrix=bt709:out_range=tv,format=yuv420p"
P="[0]format=rgb24[a];[1]format=gray,crop=1920:304:0:148,scale=1920:152:flags=area,format=rgb24,pad=1920:168:0:8:black[b];[a][b]vstack"
ffmpeg -v error -y -framerate 30 -i $1/%03d.jpg -framerate 30 -i $1/%03d.png -filter_complex "$P,scale=1920:1248:$X" -c:v libx264 -preset slow -crf 23 -g 60 $C $3/$2.mp4 &
ffmpeg -v error -y -framerate 30 -i $1/%03d.jpg -framerate 30 -i $1/%03d.png -filter_complex "$P,scale=1280:832:flags=lanczos:$X" -c:v libx264 -preset slow -crf 24 -g 60 $C $3/$2-small.mp4 & wait
python3 "$(dirname "$0")/still.py" $1/001.jpg $1/001.png $3/$2.webp
