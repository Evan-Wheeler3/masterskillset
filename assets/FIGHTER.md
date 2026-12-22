# Fighter for the gladiator game

Checked 22 December 2026. Nothing here has been bought. Prices are from the public listing pages and may change.

## Movements: solved, free

Both packs are by Quaternius, CC0 1.0, GLB and FBX, downloaded without a login and opened to read the clip names.
Both use a humanoid skeleton with Unreal-style bone names. The clips are made by hand, not motion capture.

| Pack (free Standard edition) | Download | Clips useful for sword and shield |
|---|---|---|
| [Universal Animation Library 2](https://opengameart.org/content/universal-animation-library-2) | 10.3 MB | `Sword_Regular_A`, `_B`, `_C`, `_Combo` and recoveries, `Sword_Block`, `Sword_Dash_RM`, `Idle_Shield_Loop`, `Idle_Shield_Break`, `Shield_OneShot`, `Shield_Dash_RM`, `Hit_Knockback` |
| [Universal Animation Library](https://opengameart.org/content/universal-animation-library) | 14.5 MB | `Sword_Idle`, `Sword_Attack`, `Hit_Chest`, `Hit_Head`, `Roll`, `Death01`, `Walk_Loop`, `Jog_Fwd_Loop`, `Sprint_Loop`, `Spell_Simple_*` (for a wizard) |

Missing from the free editions: sideways and backward steps, a parry, and more than one death.

## Bodies: candidates

"AI use" is the listing's own "Allows usage with AI" field. Ask the seller what a "No" covers before an AI assistant works on the files.

| Candidate | Price | Formats | Triangles | Textures | Animations | AI use |
|---|---|---|---|---|---|---|
| [Gladiators pack](https://www.fab.com/listings/d99c530d-13fa-4600-bf4f-3ff807a5e124), Strellok. **Best fit:** three fighters with different helmets | $14.99 | FBX, Unreal, Unity | not stated | 4K PBR | 16 | Yes |
| [Gladiator](https://www.fab.com/listings/02904625-0718-44b8-811e-7311888ea25e), MoonCat | $22.99 | FBX, Unreal, Unity | 36,770 | 4K PBR | none; Epic skeleton | No |
| [Gladiator](https://www.fab.com/listings/1d8427f8-f467-4bb4-954a-a96232fcbaad), OverVortex | $24.99 | Unreal only listed | 26,506 | 2K | 16 | Yes |
| [Gladiator, modular](https://www.fab.com/listings/2aeee5b5-428e-4147-adb0-8769f6cd805c), SDKwarrior | $54.99 | Unreal only | 16,631 | not stated | none stated | not checked |
| [Realistic bearded male base](https://www.blenderkit.com/asset-gallery-detail/539508dc-1aa7-45c5-ad33-138adab12350), BlenderKit | Free | Blend, glTF | 48,702 faces | 4K | none; rigged, no clothes or armour | not stated |

Fab's Standard License summary says use "is not limited to Unreal Engine" and allows commercial games, but not passing an asset on "on a standalone basis".
A browser game sends its model files to every player, so ship them converted and packed, never as the original download.

## Finished gladiators that cost nothing

Checked 22 December 2026 through Sketchfab's public listing data. All are CC Attribution: commercial games are allowed if the author is credited.

| Model | Triangles | Textures | Rigged | Notes |
|---|---|---|---|---|
| [Gladiator](https://sketchfab.com/3d-models/gladiator-rigged-for-ue45-6d87963667a344e2859c96081d570254), Andy Woodhead. | 116,768 | 17 | Yes, Unreal skeleton | Helmet, arm guard, sword, round shield. Author: "free to use this model in any way" |
| [Celt](https://sketchfab.com/3d-models/celt-rigged-for-ue45-f727e3ecfe5642fdb85a2def36d57539), Andy Woodhead | 124,012 | 19 | Yes, Unreal skeleton | Tattooed, sword and long shield |
| [Roman](https://sketchfab.com/3d-models/rigged-for-ue4-roman-free-a488272c15cc4aa5898c28e5141e939d), Andy Woodhead | 280,624 | 30 | Yes, Unreal skeleton | Legionary in plate armour; heaviest |
| [Gladiator](https://sketchfab.com/3d-models/gladiator-0d09ee1dde8d419b83f8014292badc9f), maned | 45,253 | 20 | Not stated | Best looking; trident. Tagged `noai`: ask the author before an AI assistant works on it |
| [Hoplomachus](https://sketchfab.com/3d-models/hoplomachus-gladiator-3cd1e1a6a87749df82161fbed96d50f7), DavidGWork | 19,703 | 28 | Not stated | Lightest; spear and dagger |

### Chosen: B, C and I

| | Model | Triangles | Rigged | Before release |
|---|---|---|---|---|
| B | [Gladiator](https://sketchfab.com/3d-models/gladiator-204ffa14fd70440e803708154b5f083c), huyunited. Helmet, flail, small shield | 78,158 | Has 1 animation, so probably | Sketchfab says CC Attribution. A [CGTrader listing](https://www.cgtrader.com/free-3d-models/character/man/gladiator-7ac625db-88c2-46ed-a2f1-182fd1f79739) with the same triangle and vertex counts says personal projects. Private testing only until the artist confirms |
| C | [Gladiator](https://sketchfab.com/3d-models/gladiator-0d09ee1dde8d419b83f8014292badc9f), maned. Helmet, trident | 45,253 | Not stated | Tagged `noai`: get the artist's permission before an AI assistant opens it. Inspired by a For Honor character, so check how close it is |
| I | [Stylized gladiator](https://sketchfab.com/3d-models/stylized-gladiator-3e1879586d17416d8dcb54494047d62b), count_zero. Bare chest, no helmet | 32,128 | Not stated | Nothing found; credit the artist |

Skipped: characters from existing games (DOOM, God of War), non-commercial licenses, and OpenGameArt's CC0 Gladiator Pack (very low detail).

### Downloaded without an account

`python3 assets/download_fighters.py` gets five of them from Objaverse, a public collection of Sketchfab models. Opened and rendered:

| File | Size | Triangles | Skeleton | Textures in this copy |
|---|---|---|---|---|
| I, Stylized gladiator | 3.2 MB | 32,128 | none, needs one | 1K |
| Gladiator, Andy Woodhead | 13.4 MB | 116,768 | 68 bones, Unreal names | 1K |
| Celt, Andy Woodhead | 11.6 MB | 124,012 | 68 bones, Unreal names | not checked |
| Roman, Andy Woodhead | 24.3 MB | 280,624 | 68 bones, Unreal names | not checked |
| Hoplomachus, DavidGWork | 17.9 MB | 19,703 | none, needs one | 1K |

None contain animations. B is not in the collection. C is, but it was left alone because of its `noai` tag.

Leads not opened, because their sites are blocked in the build environment: a Roman gladiator on [Mint](https://mint.gg/free-3d-warrior-models) (search result says CC0, no account) and [CAPUA: 12 Gladiators](https://darkplates.itch.io/capua) (license and price not confirmed).
