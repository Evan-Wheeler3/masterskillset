# House Scan

An iPhone app that guides you through scanning a house for a game: every room as splat-ready photos, and every item as its
own textured, placed model. Needs an iPhone 12 Pro or later Pro (LiDAR) on iOS 18.

**Status: compiles, not yet tried on a phone.** Expect the first real scans to turn up things to tune.

## What happens in the app

1. **Layout.** Walk the room. Apple's RoomPlan finds walls, doors, windows and furniture, with sizes and positions.
2. **Photos.** Every surface is painted red. Wipe it clean by seeing each spot from three angles. The app takes 12 MP photos
   itself, only when the phone is steady enough to be sharp, and tells you when you're too fast, too close or too dark.
   Tap *Tag item* to save the position of anything small.
3. **Items.** Each piece of furniture and tagged thing is listed. Tap one to scan it into a textured model, built on the phone.
4. **More rooms** line up with the earlier ones, after you stand in a scanned room for a moment.
5. **Export** makes one zip.

## What's in the zip

| Path | What it is |
|---|---|
| `house.json` | Every room and item: name, size, position, suggested interaction, model file |
| `shell-0.usdz` | All lined-up rooms joined: walls, doors, windows |
| `rooms/<id>/images`, `transforms.json`, `points.ply` | Training set for the splat, in Nerfstudio format |
| `rooms/<id>/mesh.obj` | LiDAR mesh, for collisions and lining things up |
| `objects/<id>/model.usdz`, `images/` | The item's model, and its photos for a finer rebuild on a Mac |

Units are metres, Y up. Everything in one `space` shares coordinates.

**Keep exports out of this repository.** It is public, and a scan shows the inside of your home. `/scans/` is ignored by Git.

## Making the splat

The phone doesn't train the splat. [Brush](https://github.com/ArthurBrussee/brush) is free and runs on Mac, Windows and Linux.
Point it at a room folder and raise its photo limit, which is 1920 pixels by default: `--max-resolution 4032`.

## Installing

- **With a Mac:** open `HouseScan.xcodeproj` in Xcode 16 or later, pick your team under Signing, change the bundle identifier
  to something of your own, and press Run with the phone plugged in.
- **Without a Mac:** the *House Scan app* workflow on GitHub builds an unsigned `.ipa`. Signing it with your Apple ID needs a
  sideloading tool. With a free Apple account the app has to be re-signed every 7 days.
