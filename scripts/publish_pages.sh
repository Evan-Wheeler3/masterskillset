#!/bin/bash
# Puts the finished arena game on the gh-pages branch, which GitHub Pages serves. Run it after building web/arena.
# The branch holds one commit, replaced each time, so old copies of the large files don't pile up.
set -euo pipefail
cd "$(dirname "$0")/.."
arena=web/arena; site=$(mktemp -d); index=$(mktemp -u); trap 'rm -rf "$site" "$index"' EXIT
mkdir "$site/build"; cp $arena/index.html $arena/*.js "$site/"; touch "$site/.nojekyll"
python3 - "$arena/build" "$site/build" <<'PY'
import json, shutil, sys
for f in {*json.load(open(sys.argv[1] + '/arena.json'))['files'], 'arena.json', 'moves.json'}: shutil.copy(f'{sys.argv[1]}/{f}', sys.argv[2])
PY
export GIT_INDEX_FILE=$index; git --work-tree="$site" add -Af "$site" 2>/dev/null || (cd "$site" && git --git-dir="$OLDPWD/.git" --work-tree=. add -Af .)
commit=$(git commit-tree "$(git write-tree)" -m "${1:-The arena game, built from $(git rev-parse --short HEAD)}")
git push --force origin "$commit:refs/heads/gh-pages"
