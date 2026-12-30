#!/bin/bash
# Self-review the assembled film: one frame at each shot's midpoint, a contact sheet, and per-shot audio energy.
set -e
cd "$(dirname "$0")"
F=${1:-out/film.mp4}
rm -rf /tmp/rev && mkdir -p /tmp/rev
python3 - <<'PY' > /tmp/rev/times.txt
import json
t=json.load(open('data/timeline40.json'))
c=0.0
for s in t['shots']:
    print(s['n'], round(c+s['dur']*0.55,2), s['dur'])
    c+=s['dur']
print('total', round(c,2), file=__import__('sys').stderr)
PY
while read -r n mid dur; do
  [ "$n" = "total" ] && continue
  ffmpeg -y -v error -ss "$mid" -i "$F" -frames:v 1 -vf scale=216:384 "/tmp/rev/shot-$n.png"
done < /tmp/rev/times.txt
python3 - <<'PY'
from PIL import Image, ImageDraw
import glob,re
files=sorted(glob.glob('/tmp/rev/shot-*.png'), key=lambda p:int(re.search(r'shot-(\d+)',p).group(1)))
cols,rows=5,7
sheet=Image.new('RGB',(216*cols,384*rows),(0,0,0))
d=ImageDraw.Draw(sheet)
for i,p in enumerate(files):
    im=Image.open(p); x=(i%cols)*216; y=(i//cols)*384
    sheet.paste(im,(x,y)); d.text((x+4,y+4), str(i+1), fill=(255,255,0))
sheet.save('/tmp/rev/sheet.png')
print('sheet', sheet.size, len(files), 'frames')
PY
echo "--- per-shot audio energy (mean volume, dB)"
while read -r n mid dur; do
  [ "$n" = "total" ] && continue
  st=$(python3 -c "
import json
t=json.load(open('data/timeline40.json'));c=0.0
for s in t['shots']:
    if s['n']==$n: print(round(c,2)); break
    c+=s['dur']")
  v=$(ffmpeg -hide_banner -nostats -ss "$st" -t "$dur" -i out/mix.wav -af volumedetect -f null - 2>&1 | grep -m1 mean_volume | awk '{print $(NF-1)}')
  printf "shot %2d  %6s s  %5s dB\n" "$n" "$dur" "$v"
done < /tmp/rev/times.txt
