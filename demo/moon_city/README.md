# Moon city at sunrise

![A figure in a spacesuit leans on a building and watches the sun rise over a domed city on the Moon](moon_city.jpg)

A still rendered in Blender Cycles. The terrain, building, domes and roads are built by the script; the rest are free assets.
Artistic licence: Earth is about 2.5 times its true size in the sky, and the glow near the horizon is a thin haze added in the grade.

    pip install bpy pillow numpy
    python3 demo/moon_city/fetch.py                                    # about 240 MB
    python3 demo/moon_city/astro.py                                    # pose and restyle the suit
    python3 demo/moon_city/scene.py --width 2560 --samples 80 --out final
    python3 demo/moon_city/grade.py final.exr final_z.exr final.png    # bloom, haze, film look

`--width 1000 --samples 16` gives a preview in about 90 seconds on 4 cores.

## Credits

CC Attribution 4.0 models from Sketchfab, by way of [Objaverse](https://huggingface.co/datasets/allenai/objaverse). All were adapted:

| Model | Artist |
|---|---|
| [Animated Astronaut Character in Space Suit Loop](https://sketchfab.com/3d-models/8fe5c8d3365e4d87bb7bc253d53a64e1) | LasquetiSpice |
| [Sci-Fi Tower](https://sketchfab.com/3d-models/c271103cd2f84ed3992baeda6416bbb0) | jonathan.leclerc96 |
| [Futuristic building](https://sketchfab.com/3d-models/8cb99bb8e540450eb11c2bddeac1343a) | oleksandr_zymohliad |
| [Neon Challenge Scifi Buildings (Blockout)](https://sketchfab.com/3d-models/52977a33319d403b82857e4512ea3486) | toomanydemons |
| [sci-fi building concept](https://sketchfab.com/3d-models/ef51819f82974cf7805659058d5b4f59) | David06 |
| [Sci-Fi City - public domain](https://sketchfab.com/3d-models/b353532235bb4c45afeac578187c9be1) | unityfan777 |
| [Free Spaceship Unitron](https://sketchfab.com/3d-models/20a3bf99baf943f2887cb586b5195224) | malovsky |

Lunar ground and moon rocks: [Poly Haven](https://polyhaven.com) (CC0). Earth textures: the [three.js](https://github.com/mrdoob/three.js) examples.
