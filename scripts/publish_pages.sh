#!/bin/bash
# Puts one or more games on the gh-pages branch, which GitHub Pages serves, and refreshes the menu (web/index.html and web/covers).
#   scripts/publish_pages.sh <folder on the site> <folder with the finished game>
#   scripts/publish_pages.sh arena web/arena          # build the game first
#   scripts/publish_pages.sh kraken web/kraken jellyfish web/jellyfish     # several at once
#   scripts/publish_pages.sh                          # the menu only
# Every other game on the site stays as it is. A new game also needs a link in web/index.html and a cover.
# Every game must pass scripts/check.mjs first. The shared kit (web/kit) goes along when a game uses it.
# It stops before removing a menu link or part of a live game. ALLOW_REMOVE=1 in front lets it.
set -euo pipefail
cd "$(dirname "$0")/.."
games=("$@"); root=$PWD; site=$(mktemp -d)/site; names=
for ((i = 0; i < $#; i += 2)); do name=${games[i]}; game=${games[i+1]:-}; names+="${names:+, }$name"
  [[ $name =~ ^[a-z0-9-]+$ && $name != covers && -f $game/index.html ]] || { echo "usage: $0 <name> <folder with an index.html>" >&2; exit 1; }
done
folders=(); for ((i = 1; i < $#; i += 2)); do f=$(realpath --relative-to=web "${games[i]}"); folders+=("${f%%/*}"); done
if (($#)); then node scripts/check.mjs "${folders[@]}" || { echo "Not published: fix what is marked NEW" >&2; exit 1; }; fi
git fetch -q origin gh-pages
git worktree add -q --detach "$site" FETCH_HEAD; trap 'cd "$root"; git worktree remove --force "$site"' EXIT
cp web/index.html "$site/"; rm -rf "$site/covers"; mkdir "$site/covers"; touch "$site/.nojekyll"
for ((i = 0; i < $#; i += 2)); do name=${games[i]}; game=${games[i+1]}; rm -rf "${site:?}/$name"; python3 - "$game" "$site/$name" <<'PY'
import json, shutil, sys
from pathlib import Path
src, dst = map(Path, sys.argv[1:])
shutil.copytree(src, dst, ignore=shutil.ignore_patterns('*.py', '*.mjs', '*.npy', 'README.md', 'src_*', '.git*', '__pycache__', 'node_modules', 'package*.json', 'downloads', 'tools', 'project.json'))
if (src / 'build/scene.json').exists() and isinstance((scene := json.load(open(src / 'build/scene.json'))).get('bytes'), dict):     # so does the forge's
    for f in (dst / 'build').iterdir():
        if f.is_file() and f.name not in {*scene['bytes'], 'scene.json'}: f.unlink()
if (src / 'build/arena.json').exists():     # the arena's build folder also holds working files
    keep = {*json.load(open(src / 'build/arena.json'))['files'], 'arena.json', 'moves.json'}
    for f in (dst / 'build').iterdir():
        if f.name not in keep: shutil.rmtree(f) if f.is_dir() else f.unlink()
if (src / 'build/game.bin').exists():       # On the Fly packs everything it loads into game.bin
    for f in (dst / 'build').iterdir():
        if f.is_file() and f.name not in ('game.bin', 'game.json'): f.unlink()
PY
done
if grep -rqs --include='*.html' --include='*.js' '\.\./kit/' "$site"; then mkdir -p "$site/kit"; cp -r web/kit/v* web/kit/three-* "$site/kit/"; fi
python3 - "$site" ${games[@]+"${games[@]}"} <<'PY'
import os, re, shutil, subprocess, sys
from pathlib import Path
site, names = Path(sys.argv[1]), sys.argv[2::2]
git = lambda *a: subprocess.run(['git', '-C', site, *a], capture_output=True, text=True, check=True).stdout
links = lambda html: set(re.findall(r'<a href="([^"#]+)"', html))
menu = (site / 'index.html').read_text(); new = links(menu); problems = []
lost = sorted(links(git('show', 'HEAD:index.html')) - new)
if lost: problems.append('the menu would lose ' + ', '.join(lost) + '. Is web/index.html out of date?')
for name in names:
    if name + '/' not in new: problems.append(f'web/index.html has no link to {name}/')
    gone = [f for f in git('ls-tree', '--name-only', f'HEAD:{name}').split('\n') if f and not (site / name / f).exists()] if (name in git('ls-tree', '--name-only', 'HEAD').split('\n')) else []
    if gone: problems.append(f'{name} would lose ' + ', '.join(gone) + '. Was it built?')
if problems and os.environ.get('ALLOW_REMOVE') == '1': print('Going on:', *problems, sep='\n  '); problems = []
problems += [f'the menu links to {l}, which is not on the site' for l in sorted(new) if '://' not in l and not (site / l / 'index.html').exists()]
for cover in sorted(set(re.findall(r'src="(covers/[^"]+)"', menu))):
    if Path('web', cover).exists(): shutil.copy(Path('web', cover), site / cover)
    else: problems.append(f'web/{cover} is missing')
if problems: sys.exit('Not published:\n  ' + '\n  '.join(problems))
PY
cd "$site"; git add -Af .
if git diff --cached --quiet; then echo "Nothing changed"; exit; fi
git commit -qm "${names:-Menu}: update, built from $(git -C "$root" rev-parse --short HEAD)"; git push origin HEAD:gh-pages
