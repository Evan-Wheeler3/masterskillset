#!/bin/bash
# Puts three.js and the sounds into web/forge/build/. Needs npm, ffmpeg, and FREESOUND_TOKEN (or a proxy that adds it).
set -euo pipefail
cd "$(dirname "$0")"; out=$PWD/build; tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT; mkdir -p "$out/three" "$out/sound"
(cd "$tmp"; npm pack --silent three@0.180.0 >/dev/null; tar xf three-0.180.0.tgz)
cp "$tmp"/package/build/three.{module,core}.min.js "$tmp/package/LICENSE" "$out/three/"
for f in loaders/GLTFLoader utils/BufferGeometryUtils postprocessing/{EffectComposer,Pass,RenderPass,ShaderPass,MaskPass,UnrealBloomPass,OutputPass} shaders/{CopyShader,LuminosityHighPassShader,OutputShader}; do mkdir -p "$out/three/addons/${f%/*}"; cp "$tmp/package/examples/jsm/$f.js" "$out/three/addons/$f.js"; done

# Freesound recordings, all CC0: 395860 "Hammering metall" by jokallset, 321889 "Hammer and anvil" by Duasun, 47835 "fire2" by tc630
for id in 395860 321889 47835; do
  url=$(curl -fsS --retry 4 --retry-delay 3 ${FREESOUND_TOKEN:+-H "Authorization: Token $FREESOUND_TOKEN"} "https://freesound.org/apiv2/sounds/$id/" | python3 -Ic 'import json,sys; print(json.load(sys.stdin)["previews"]["preview-hq-mp3"])')
  curl -fsS --retry 4 -o "$tmp/$id.mp3" "$url"; sleep 1
done
cut() { ffmpeg -loglevel error -y -ss "$2" -t "$3" -i "$tmp/$1.mp3" -ac 1 -ar 44100 -af "afade=t=out:st=$(python3 -c "print($3-$5)"):d=$5" -b:a 96k "$out/sound/$4.mp3"; }
n=0; for t in 0.73 1.22 1.68 4.96 5.66 7.15; do n=$((n+1)); cut 395860 $t 0.42 "hot$n" 0.15; done   # dull blows on soft steel
n=0; for t in 8.08 9.94 11.38; do n=$((n+1)); cut 321889 $t 0.46 "ring$n" 0.1; done                   # bare anvil
cut 321889 23.78 1.7 ring4 1
cut 47835 0 12 fire 0.02
ls -la "$out/sound"
