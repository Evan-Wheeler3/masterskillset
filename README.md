# masterskillset

Browser games, tools, 3D films, an iPhone app, and the catalogue of free 3D assets they are built from.
Each project has its own folder with its own README. The live ones are at https://evan-wheeler3.github.io/masterskillset/.

## Starting something

    node scripts/new_project.mjs my-game "My Game" "What it is, in one sentence."      # a game that already passes every check
    node scripts/new_project.mjs my-film "My Film" "What it is." --template video      # a film or Short
    node scripts/check.mjs my-game                                                     # the gate

[STANDARDS.md](STANDARDS.md) has the limits and how they are enforced. [web/kit](web/kit) is the code all new games share.
[docs/TOOLS.md](docs/TOOLS.md) records which outside tools were tried, with measurements.
[SKILLS.md](SKILLS.md) lists what Claude can do here: animation, sound, music, story, cutscenes, particles, rendering and more.

## On the games site

| Name | Source | Folder on the site | Build first? |
|---|---|---|---|
| Skyray | [web/skyray](web/skyray) | `skyray` | no |
| Low Pass | [web/jet](web/jet) | `low-pass` | yes |
| Strange Skies | [web/strange-skies](web/strange-skies) | `strange-skies` | no |
| Touchdown | [web/touchdown](web/touchdown) | `touchdown` | no |
| Coast Road | [web/coast-road](web/coast-road) | `coast-road` | yes |
| First Heat | [web/forge](web/forge) | `forge` | yes |
| Delete Florida | [web/delete-florida](web/delete-florida) | `delete-florida` | no |
| Straight Down | [web/dig](web/dig) | `straight-down` | no |
| Arena | [web/arena](web/arena) | `arena` | yes |
| Release the kraken | [web/kraken](web/kraken) | `kraken` | no |
| The hungry sea | [web/hungry-sea](web/hungry-sea) | `hungry-sea` | no |
| All Four | [web/allfour](web/allfour), rooms in [web/allfour-rooms](web/allfour-rooms) | `all-four` | no |
| Crooked wires | [web/electrician](web/electrician) | `crooked-wires` | no |
| Nothing moves | [web/museum](web/museum) | `nothing-moves` | yes |
| On the Fly | [web/on-the-fly](web/on-the-fly) | `on-the-fly` | yes |
| The Drowned Library | [web/library](web/library) | `drowned-library` | yes |
| Castle storeroom | [web/storeroom](web/storeroom) | `storeroom` | yes |
| Jellyfish in ASCII | [web/jellyfish](web/jellyfish) | `jellyfish` | no |
| Sketch to shot | [web/storyboard](web/storyboard) | `sketch-to-shot` | yes |
| Portrait lessons | [web/portrait](web/portrait) | `portrait` | needs `vendor/` |

The menu also links to two games on their own sites: Daily CTP, whose source is in a private repository, and
Crockett Disc Golf, whose source is on the branch `claude/keen-goodall-d74pf3`.

## Not on the games site

[Mirage](web/mirage), [Woolmoor](web/woolmoor), [Dead Even](web/dead-even), [Hako Drift](web/hako-drift), [Mayfly](web/mayfly),
[Changeover](web/changeover), [Last Exit 1999](web/last-exit), [Low tide](web/aquarium), [The Lamplighter](web/workshop)

## Everything else

| Folder | What it is |
|---|---|
| [assets/](assets) | Catalogue of 177 CC0 assets for Unreal Engine 5, with download scripts |
| [demo/](demo) | Scenes rendered from the catalogue, and the Moon city still |
| [film/](film) | The Long Low Tide, a procedural 3D short film |
| [video/](video) | Forest creek, a 21-second film in one shot |
| [ios/HouseScan/](ios/HouseScan) | House Scan, an iPhone app for scanning a house |
| [scripts/](scripts) | New projects, the gates, 3D models, sounds, films, publishing, and the asset catalogue |
| [templates/](templates), [standards/](standards) | Starting points for games and films, and the limits they are checked against |
| [.claude/skills/](.claude/skills) | Claude's skills. [SKILLS.md](SKILLS.md) is the list |

## Publishing

The site is served from the `gh-pages` branch. `web/index.html` is its menu and `web/covers/` its pictures.

    scripts/publish_pages.sh skyray web/skyray      # folder on the site, then source folder
    scripts/publish_pages.sh                        # the menu only

The script leaves other games alone. It stops if it would remove a menu link, or part of a live game (usually because the game
was not built first). To remove something on purpose, put `ALLOW_REMOVE=1` in front.

To add a game, add a link in `web/index.html` and a 3:2 cover in `web/covers/`, then publish it.

The licence of the BlenderKit models in Coast Road does not allow passing them on as separate files: publish only its packed build.
