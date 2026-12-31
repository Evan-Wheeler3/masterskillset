#!/bin/bash
# Proves the tools work: makes a game, a film and a model from the templates, and they must pass. Then breaks them, and they must fail.
#   scripts/selftest.sh
set -uo pipefail
cd "$(dirname "$0")/.."; bad=0; g=web/zz-selftest v=videos/zz-selftest
[[ -e $g || -e $v ]] && { echo "$g or $v is left from an earlier run; remove it first" >&2; exit 2; }
keep=$(mktemp); cp README.md "$keep"; k=.claude/skills/zz-selftest; trap 'rm -rf "$g" "$v" "$k"; cp "$keep" README.md' EXIT
want() { local code=$1 name=$2; shift 2; local out; out=$("$@" 2>&1); local got=$?; if [[ $got == "$code" ]]; then echo "ok   $name"; else echo "BAD  $name (exit $got)"; echo "$out" | tail -8; bad=1; fi; }
want 0 "new game" node scripts/new_project.mjs zz-selftest 'Self <test> & "more"' 'Tests the "tools" & <nothing> else.'
want 0 "new film" node scripts/new_project.mjs zz-selftest "Self test" "Tests the tools." --template video
echo "web/zz-selftest videos/zz-selftest" >> README.md
want 0 "kit" node web/kit/test.mjs
want 0 "model from Poly Haven" node scripts/asset.mjs get boulder_01 $g --as far
want 2 "model without a free licence is refused" node scripts/asset.mjs pack x.glb $g --as prop --by A --source b --license CC-BY-NC
want 0 "good game passes" node scripts/check.mjs zz-selftest
want 0 "skills" node scripts/skills.mjs check
want 0 "sound is packed" bash -c "ffmpeg -v error -y -f lavfi -i sine=440:duration=1 $g/a.wav && node scripts/sound.mjs pack $g/a.wav $g --as effect --name beep --by Me --license own --source selftest; r=\$?; rm -f $g/a.wav; exit \$r"
want 2 "sound without a free licence is refused" node scripts/sound.mjs pack x.wav $g --as effect --by A --source b --license CC-BY-NC
printf '== start\nAnn: Hello.\n-> END\n' > $g/words.story.txt
want 0 "game with sound and story passes" node scripts/check.mjs zz-selftest --static
printf '== start\n-> nowhere\n' > $g/words.story.txt
want 1 "broken story fails" node scripts/check.mjs zz-selftest --static
rm $g/words.story.txt
want 0 "good film renders and passes" node scripts/video.mjs render zz-selftest
want 0 "good film project passes" node scripts/video.mjs check zz-selftest
sed -i 's/id="go" disabled/id="go" disabled style="width:9000px"/; s/<meta name="description"[^>]*>//' $g/index.html; echo '[]' > $g/credits.json
want 1 "bad game fails" node scripts/check.mjs zz-selftest
sed -i 's/rnd(i + 300) \* 7/Math.random() * 7/' $v/index.html
want 1 "bad film fails" node scripts/video.mjs check zz-selftest
mkdir -p $k; printf -- '---\nname: zz-selftest\ndescription: Does a thing. Use when testing.\nmetadata:\n  group: Quality\n  proof: node web/kit/test.mjs\n---\nRun `scripts/not-there.mjs`.\n' > $k/SKILL.md
want 1 "skill that points at nothing fails" node scripts/skills.mjs check
mkdir zz-stray; touch zz-stray/a; git add -N zz-stray/a
want 1 "stray folder fails" node scripts/check.mjs --guard HEAD
git reset -q zz-stray; rm -r zz-stray
want 0 "tidy layout passes" node scripts/check.mjs --guard HEAD
exit $bad
