# Low Pass

Live at https://evan-wheeler3.github.io/masterskillset/low-pass/ (the site calls this folder `low-pass`).

`web/jet/` is a jet flying game over a real city, for phone and computer browsers. Fly freely and find landmarks, race through rings, start anywhere by tapping the map, and choose dawn, day, sunset or night. Drag to steer (or arrow keys, or a gamepad): pull down to climb, push up to dive, hold down for a loop. The map screen has a switch for the other way round. The Roll button (Q and E, or the shoulder buttons) does barrel rolls. Free flight, also on the map screen, turns off self-leveling. Low flying, close calls, bridges, rolls and loops earn points that are yours after three calm seconds and lost in a crash; ranks unlock paint. Every race has three levels: Club, Pro (backwards, smaller rings that move) and Ace (one miss ends it); a medal opens the next level, and a ghost of your best run flies along. The eye button moves into the cockpit, where the screens and the sight work. The map screen also has bigger text, high contrast, colors shifted for color blindness, and fewer effects. Finds, points and best times are saved in the browser.

The city is built from open data: the shape of the ground, aerial and satellite photos, every building outline with its height, roads, bridges, water, land use and neighborhood names. Where no aerial photo has been downloaded, the ground is painted from the 10 m satellite picture, the streets, the car parks and the land use. Trees stand where the pictures show canopy; which cars are parked where, window lights and some building heights are made up.

    pip install numpy pillow scipy shapely pyproj pyarrow rasterio
    python3 web/jet/build.py nashville          # writes web/jet/build/nashville (not in Git)
    python3 -m http.server -d web/jet
    python3 web/jet/tally.py nashville          # after build.py; the counter needs it
    scripts/publish_pages.sh low-pass web/jet   # puts it on the games site

- `cities.json`: the cities. A new one needs a centre, its cloud-free Sentinel-2 scenes, and the places that deserve sharper photos; landmarks, races and corrections are optional. The USGS photos cover the US only.
- `build.py` and `imagery.py`: download the data and pack it. The USGS photo server can be very slow. `--now` builds with the photos that have arrived and paints the rest from the satellite picture and the street map; run it again later for more.
- `world.js`: loads ground, photos, buildings, trees, lights and traffic around the jet, knows what is solid, and leaves out blocks that are hidden behind others. `squeeze.js`: a worker that packs photos in the graphics card's own format. `cockpit.js`: the panel and the sight. `shaders.js`: materials and light. `post.js`: sun shadows, reflections and camera effects (contact shading, glow, light shafts, film colours), in three levels that drop by themselves when frames come late. `life.js`: airliners, the paddle steamer, balloons at dawn, fireworks at night. `feel.js`: points, first-flight lessons, spray and smoke. `models.js`: the jet and the hand-made landmarks. `main.js`: flying, camera, races and screens. `audio.js`: synthesised sound and music.
- `lib/` is three.js 0.180 (MIT).

Add `?debug` to the address to reach the game from the browser console as `game`.

Data: aerial photos USGS NAIP (public domain); satellite photos contain modified Copernicus Sentinel data 2026; ground from AWS Terrain Tiles (USGS 3DEP); buildings, roads, water and places from Overture Maps, which includes © OpenStreetMap contributors (ODbL), Esri and Microsoft.
