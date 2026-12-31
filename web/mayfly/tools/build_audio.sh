#!/bin/bash
# Fetch the CC0 recordings from freesound.org (needs an API token as $FREESOUND_TOKEN unless a proxy adds one), trim and compress them.
set -euo pipefail
out=$(cd "$(dirname "$0")/.." && pwd)/assets/audio; mkdir -p "$out"; tmp=$(mktemp -d); auth=(); [[ -n ${FREESOUND_TOKEN:-} ]] && auth=(-H "Authorization: Token $FREESOUND_TOKEN")
get() { # name id start length bitrate
  curl -sf -m 40 "${auth[@]}" "https://freesound.org/apiv2/sounds/$2/?fields=id,name,username,license,previews" -o "$tmp/$1.json"
  curl -sf -m 60 "$(python3 -I -c 'import json,sys; d=json.load(open(sys.argv[1])); assert "zero" in d["license"], d["license"]; print(d["previews"]["preview-hq-mp3"])' "$tmp/$1.json")" -o "$tmp/$1.mp3"
  ffmpeg -v error -y -ss "$3" -t "$4" -i "$tmp/$1.mp3" -ac 1 -ar 32000 -af "loudnorm=I=-20:TP=-2,afade=t=in:d=0.01" -b:a "$5" "$out/$1.mp3"; }
while read -r l; do [[ -z $l ]] && continue; get $l </dev/null & (( $(jobs -r | wc -l) >= 4 )) && wait -n; done <<'L'
creek 405138 0 16 56k
river 544837 0 17 56k
falls 698306 5 18 56k
lake 528067 1 20 48k
birds 733772 2 26 56k
night 268962 4 22 48k
rain 671244 4 22 48k
fire 508110 2 18 48k
sizzle 534483 2 9 48k
reelin 507072 0.3 5 64k
reelrun 507070 0.2 4 64k
swish 60006 0 0.4 64k
plop 853279 0 0.4 64k
splash 398039 0 1.8 64k
splashbig 591348 0 3 64k
flutter 679400 0 3 64k
step 384859 0 0.7 48k
hammer 364849 0 1.8 56k
coin 495643 0 1.1 56k
page 484933 0 1.1 56k
loon 428077 0 3.8 56k
kalimba 536549 0 0.8 64k
L
wait; python3 -I - "$tmp" "$out" <<'P'
import json,sys,glob,os
print(json.dumps(sorted(({'name':os.path.basename(f)[:-5],**{k:json.load(open(f))[k] for k in('id','username','license')}} for f in glob.glob(sys.argv[1]+'/*.json')),key=lambda x:x['name']),indent=0),file=open(sys.argv[2]+'/credits.json','w'))
P
ls "$out" | wc -l; du -sh "$out"
