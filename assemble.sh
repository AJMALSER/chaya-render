#!/bin/bash
# Assemble the film from the per-shot clips, check each one, then mux the mix.
set -e
cd "$(dirname "$0")"
mkdir -p out/arts
LIST=out/arts/list.txt
: > "$LIST"
FAIL=0
for n in $(seq 1 35); do
  f="out/arts/shot-$n.mp4"
  if [ ! -f "$f" ]; then echo "MISSING shot $n"; FAIL=1; continue; fi
  want=$(python3 -c "import json;t=json.load(open('data/timeline40.json'));s=[x for x in t['shots'] if x['n']==$n][0];print(round(s['dur']*24))")
  got=$(ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of csv=p=0 "$f")
  dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")
  printf "shot %2d  frames %4s / %4s  dur %s\n" "$n" "$got" "$want" "$dur"
  if [ "$got" != "$want" ]; then echo "  FRAME COUNT MISMATCH"; FAIL=1; fi
  echo "file '$(pwd)/$f'" >> "$LIST"
done
if [ "$FAIL" != "0" ]; then echo "not assembling: fix the shots above"; exit 1; fi
ffmpeg -y -v error -f concat -safe 0 -i "$LIST" -c copy out/picture.mp4
ffmpeg -y -v error -i out/picture.mp4 -i out/mix.wav -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p \
  -af apad=pad_dur=1 -c:a aac -b:a 192k -movflags +faststart -shortest out/film.mp4
ffprobe -v error -show_entries format=duration,size -show_entries stream=codec_name,width,height,r_frame_rate -of default=nw=1 out/film.mp4
