// Everything in the garage. Parts change how the board rides (1 is the plain board). Looks change nothing but looks.
// turn: how fast it carves   stable: how well it keeps its balance over bumps and gravel   grip: hold in bends   bite: braking in a slide
// quick: how fast it breaks into a slide   speed: less drag   rough: how well it copes with gravel   bonus: points
const P = (id, name, price, stars, line, s = {}, o = {}) => ({ id, name, price, stars, line, s, ...o });
export const PARTS = {
  deck: [
    P('pintail', 'Pintail', 0, 0, 'The one you learned on. Does everything well enough.'),
    P('surf', 'Surf Stub', 450, 3, 'Short and curvy. Carves like water, easily upset by bumps.', { turn: 1.18, quick: 1.12, stable: .88 }),
    P('drop', 'Drop Deck', 900, 7, 'Stands low to the road, so braking slides are easy.', { stable: 1.12, bite: 1.10, turn: .96 }),
    P('fish', 'Fishtail', 1300, 11, 'Wide old-school shape that holds a bend.', { grip: 1.08, turn: 1.08, stable: .95, bonus: 1.05 }),
    P('free', 'Freerider', 2000, 16, 'Kicks at both ends. Snaps sideways and stays there.', { quick: 1.28, bite: .92, turn: 1.04, bonus: 1.10 }),
    P('downhill', 'Downhill Speedboard', 3200, 24, 'Long, stiff and steady at any speed. Wide turns.', { stable: 1.34, speed: 1.06, turn: .88 })
  ],
  trucks: [
    P('stock', 'Standard Trucks', 0, 0, 'Middle of the road.'),
    P('loose', 'Loose Carvers', 350, 2, 'Soft bushings. Turns sharply, upset sooner by bumps.', { turn: 1.18, stable: .86 }),
    P('tight', 'Tight Speed Trucks', 700, 8, 'Hard bushings. Rock steady tuck, wide turns.', { stable: 1.24, turn: .88 }),
    P('cast', 'Wide Cast', 1400, 14, 'A broad stance that grips and calms the board.', { grip: 1.07, stable: 1.10, quick: .95 }),
    P('cnc', 'Precision Milled', 2900, 26, 'No slop at all. Quick and steady both.', { turn: 1.12, stable: 1.16, speed: 1.02 })
  ],
  wheels: [
    P('all', '70 mm All-rounders', 0, 0, 'Fine anywhere.'),
    P('hard', '62 mm Hard Pucks', 300, 1, 'Small and hard. Long, easy slides, less grip.', { quick: 1.22, bite: .80, grip: .92, speed: .97, bonus: 1.08 }),
    P('cloud', '80 mm Soft Clouds', 800, 6, 'Big and soft. Fast, and forgives gravel. Harder to slide.', { speed: 1.07, grip: 1.05, rough: 1.5, quick: .84 }),
    P('sharp', '72 mm Race Lips', 1700, 15, 'Square edges. Huge grip and strong brakes.', { grip: 1.12, bite: 1.18, quick: .86, speed: 1.03 }),
    P('dirt', '95 mm Dirt Rollers', 2300, 20, 'Air-filled. Gravel barely slows them.', { rough: 2.6, grip: 1.03, speed: .98, quick: .9 }),
    P('comet', '76 mm Comets', 3000, 28, 'The fastest urethane money can buy.', { speed: 1.12, grip: 1.06, bite: 1.05 })
  ],
  shoes: [
    P('low', 'Canvas Lows', 0, 0, 'Classic. Broken in.', {}, { dye: [.52, .012, .03] }),
    P('high', 'Canvas High Tops', 250, 1, 'Ankle support and attitude.', {}, { dye: [.010, .014, .030] }),
    P('skate', 'Suede Skate Shoes', 400, 4, 'Thick tongue, flat sole.', { brake: 1.03 }, { dye: [.028, .032, .060] }),
    P('slide', 'Socks and Slides', 300, 5, 'Bold. Points up, brakes down.', { bonus: 1.15, brake: .92 }, { dye: [.006, .006, .007] }),
    P('flip', 'Flip-flops', 450, 8, 'Beach rules. More points, weaker brakes.', { bonus: 1.30, brake: .85 }, { dye: [.10, .60, .50] }),
    P('derby', 'Leather Derbies', 600, 10, 'Late for work. Style counts.', { bonus: 1.10 }, { dye: [.30, .17, .125] }),
    P('winter', 'Felt Slippers', 700, 13, 'Warm. Suspiciously good on snow.', { rough: 1.15, bonus: 1.05 }, { dye: [.030, .042, .085] }),
    P('bunny', 'Bunny Slippers', 1200, 18, 'Nobody expects the bunny. Half again as many points.', { bonus: 1.50, brake: .85, turn: .97 }, { dye: [.80, .28, .38] }),
    P('moon', 'Moon Boots', 1800, 22, 'Big silver soles that shrug off gravel.', { rough: 1.6, turn: .95, bonus: 1.10 }, { dye: [.62, .63, .66], metal: 1 }),
    P('gold', 'Solid Gold Lows', 5000, 40, 'Completely unnecessary.', { bonus: 1.20 }, { dye: [.95, .60, .16], metal: 1 }),
    P('bare', 'Barefoot', 0, 12, 'Double points. Poor brakes, and touching gravel ends the ride.', { bonus: 2, brake: .72 }, { bare: 1, dye: [1, 1, 1] })
  ]
};
const C = (id, name, price, c, o = {}) => ({ id, name, price, c, ...o });
const DYES = [C('red', 'Red', 60, [.52, .012, .03]), C('black', 'Black', 60, [.012, .012, .014]), C('navy', 'Navy', 60, [.016, .028, .085]), C('white', 'White', 80, [.68, .67, .64]), C('green', 'Forest', 80, [.03, .13, .05]), C('mustard', 'Mustard', 80, [.52, .27, .025]), C('sky', 'Sky', 80, [.10, .34, .60]), C('violet', 'Violet', 100, [.17, .06, .40]), C('pink', 'Pink', 100, [.78, .16, .32]), C('orange', 'Orange', 100, [.75, .17, .02]), C('teal', 'Teal', 100, [.02, .30, .29]), C('tan', 'Tan', 80, [.36, .20, .09])];
export const LOOKS = {
  stain: { name: 'Deck colour', for: 'deck', list: [C('maple', 'Maple', 0, [.50, .27, .11]), C('walnut', 'Walnut', 80, [.13, .055, .025]), C('ink', 'Black', 100, [.012, .012, .014]), C('cherry', 'Cherry', 120, [.42, .035, .02]), C('ocean', 'Ocean', 120, [.015, .13, .27]), C('moss', 'Moss', 120, [.06, .14, .045]), C('sunny', 'Sunny', 140, [.72, .36, .02]), C('rose', 'Rose', 140, [.65, .13, .22]), C('ice', 'White', 140, [.68, .70, .70]), C('goldleaf', 'Gold leaf', 900, [.90, .56, .15], { metal: 1 })] },
  grip: { name: 'Grip tape', for: 'deck', list: [C('black', 'Plain black', 0, null), C('stripe', 'Racing stripe', 90), C('sunset', 'Sunset', 160), C('waves', 'Waves', 160), C('check', 'Checkers', 160), C('topo', 'Contour lines', 200), C('bolt', 'Lightning', 220), C('peaks', 'Peaks', 240), C('flame', 'Flames', 260), C('koi', 'Koi', 320), C('stars', 'Star field', 360), C('clear', 'Clear on wood', 120)] },
  art: { name: 'Underside', for: 'deck', list: [C('none', 'Bare wood', 0, null), C('sunset', 'Sunset', 140), C('waves', 'Waves', 140), C('check', 'Checkers', 140), C('topo', 'Contour lines', 160), C('bolt', 'Lightning', 160), C('peaks', 'Peaks', 180), C('flame', 'Flames', 200), C('koi', 'Koi', 240), C('stars', 'Star field', 260)] },
  metal: { name: 'Truck finish', for: 'trucks', list: [C('raw', 'Raw', 0, [.55, .56, .57]), C('black', 'Black', 80, [.02, .02, .022]), C('white', 'White', 80, [.65, .65, .64], { paint: 1 }), C('red', 'Red', 120, [.50, .015, .015]), C('blue', 'Blue', 120, [.02, .09, .42]), C('gold', 'Gold', 400, [.85, .52, .14]), C('neo', 'Oil slick', 700, [.5, .4, .6], { neo: 1 })] },
  urethane: { name: 'Wheel colour', for: 'wheels', list: [C('orange', 'Orange', 0, [.75, .16, .015]), C('black', 'Black', 50, [.02, .02, .022]), C('white', 'White', 50, [.66, .64, .58]), C('red', 'Red', 60, [.55, .015, .02]), C('mint', 'Mint', 60, [.14, .56, .40]), C('blue', 'Blue', 60, [.02, .16, .58]), C('purple', 'Purple', 80, [.24, .05, .50]), C('pink', 'Pink', 80, [.80, .13, .30]), C('glow', 'Glow green', 600, [.12, .9, .25], { glow: 1 }), C('ember', 'Glow ember', 600, [1, .20, .03], { glow: 1 })] },
  dye: { name: 'Shoe colour', for: 'shoes', list: [C('stock', 'As it comes', 0, null), ...DYES] },
  skin: { name: 'Skin', for: 'shoes', free: 1, list: [C('s1', 'Tone 1', 0, [1.10, 1.06, 1.06]), C('s2', 'Tone 2', 0, [.92, .84, .76]), C('s3', 'Tone 3', 0, [.68, .54, .42]), C('s4', 'Tone 4', 0, [.40, .27, .19]), C('s5', 'Tone 5', 0, [.20, .125, .09])] }
};
export const START = { deck: 'pintail', trucks: 'stock', wheels: 'all', shoes: 'low', stain: 'maple', grip: 'black', art: 'sunset', metal: 'raw', urethane: 'orange', dye: 'stock', skin: 's2' };
export const slotOf = k => PARTS[k] || LOOKS[k].list;
export const item = (k, id) => slotOf(k).find(x => x.id === id) || slotOf(k)[0];
// all the parts on a board, multiplied together, ready for the ride
export function setupOf(gear) { const s = { turn: 1, stable: 1, grip: 1, bite: 1, quick: 1, speed: 1, rough: 1, bonus: 1, brake: 1 }; for (const k in PARTS) { const p = item(k, gear[k]).s; for (const q in p) s[q] *= p[q]; } s.bare = item('shoes', gear.shoes).bare ? 1 : 0; return s; }
// the same numbers as six bars from 0 to 1 for the garage
export const BARS = [['Top speed', s => (s.speed - .84) / .36], ['Stability', s => (s.stable - .55) / 1.15], ['Turning', s => (s.turn - .55) / .95], ['Grip', s => (s.grip - .74) / .56], ['Braking', s => (s.bite * s.brake - .40) / 1.15], ['Slides', s => (s.quick - .50) / 1.25], ['Points', s => (s.bonus - .60) / 1.8]];
