#!/bin/bash
# Download every artifact of a workflow run into out/arts/ (shot-N.mp4 + shot-N.json).
set -e
cd "$(dirname "$0")"
RID=${1:?run id}
TOK=$(cat .ghtok)
mkdir -p out/arts
curl -s -H "Authorization: Bearer $TOK" "https://api.github.com/repos/AJMALSER/chaya-render/actions/runs/$RID/artifacts?per_page=100" \
 | python3 -c "
import json,sys
d=json.load(sys.stdin)
for a in d.get('artifacts',[]): print(a['id'], a['name'])" > /tmp/arts.txt
n=0
while read -r id name; do
  [ -f "out/arts/$name.mp4" ] && continue
  curl -sL -H "Authorization: Bearer $TOK" "https://api.github.com/repos/AJMALSER/chaya-render/actions/artifacts/$id/zip" -o /tmp/art.zip
  unzip -o -q /tmp/art.zip -d out/arts/
  n=$((n+1))
done < /tmp/arts.txt
echo "downloaded $n artifacts"; ls out/arts/*.mp4 2>/dev/null | wc -l
