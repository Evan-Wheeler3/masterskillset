#!/bin/bash
# Puts one game on the gh-pages branch, which GitHub Pages serves, and refreshes the menu (web/index.html and web/covers).
#   scripts/publish_pages.sh <folder on the site> <folder with the finished game>
#   scripts/publish_pages.sh arena web/arena          # build the game first
#   scripts/publish_pages.sh                          # the menu only
# Every other game on the site stays as it is. A new game also needs a link in web/index.html and a cover.
set -euo pipefail
cd "$(dirname "$0")/.."
name=${1:-}; game=${2:-}; root=$PWD; site=$(mktemp -d)/site
if [[ -n $name ]]; then [[ $name =~ ^[a-z0-9-]+$ && $name != covers && -f $game/index.html ]] || { echo "usage: $0 <name> <folder with an index.html>" >&2; exit 1; }; fi
git fetch -q origin gh-pages
git worktree add -q --detach "$site" FETCH_HEAD; trap 'cd "$root"; git worktree remove --force "$site"' EXIT
cp web/index.html "$site/"; rm -rf "$site/covers"; cp -r web/covers "$site/"; touch "$site/.nojekyll"
if [[ -n $name ]]; then rm -rf "${site:?}/$name"; python3 - "$game" "$site/$name" <<'PY'
import json, shutil, sys
from pathlib import Path
src, dst = map(Path, sys.argv[1:])
shutil.copytree(src, dst, ignore=shutil.ignore_patterns('*.py', '*.mjs', '*.npy', '*.md', 'src_*', '.git*', '__pycache__', 'node_modules'))
if (src / 'build/scene.json').exists() and 'bytes' in (scene := json.load(open(src / 'build/scene.json'))):     # so does the forge's
    for f in (dst / 'build').iterdir():
        if f.is_file() and f.name not in {*scene['bytes'], 'scene.json'}: f.unlink()
if (src / 'build/arena.json').exists():     # the arena's build folder also holds working files
    keep = {*json.load(open(src / 'build/arena.json'))['files'], 'arena.json', 'moves.json'}
    for f in (dst / 'build').iterdir():
        if f.name not in keep: shutil.rmtree(f) if f.is_dir() else f.unlink()
PY
fi
cd "$site"; git add -Af .
if git diff --cached --quiet; then echo "Nothing changed"; exit; fi
git commit -qm "${name:-Menu}: update, built from $(git -C "$root" rev-parse --short HEAD)"; git push origin HEAD:gh-pages
