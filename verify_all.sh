#!/bin/bash
# Render one still per shot at the film's own camera, 4 at a time, into out/v40/shot-N.png
set -e
cd "$(dirname "$0")"
Q='msaa=0&shadow=1024&shrad=3&shblur=8&mist=8&rain=0.45&grassn=1300&bloomres=0.5'
mkdir -p out/v40
SHOTS=${1:-$(seq 1 35)}
for n in $SHOTS; do
  [ -f "out/v40/shot-$n.png" ] && continue
  while [ "$(jobs -rp | wc -l)" -ge 2 ]; do wait -n || true; done
  (
    mid=$(python3 -c "
import json;t=json.load(open('data/timeline40.json'));c=0.0
for s in t['shots']:
    if s['n']==$n: print(round(c+s['dur']*0.6,2)); break
    c+=s['dur']")
    node render.js --page "shot.html?n=$n&$Q" --mode still --dur 8 --still "$mid" --out "/tmp/v40_$n" >/tmp/v40_$n.log 2>&1
    cp "/tmp/v40_$n/still.png" "out/v40/shot-$n.png"
  ) &
done
wait
echo "done: $(ls out/v40/*.png 2>/dev/null | wc -l)/35"
