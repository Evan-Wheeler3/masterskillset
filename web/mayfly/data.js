// What there is to catch, tie, cook, buy and build.
export const RARITY = [
  { name: 'Common', color: '#b9d6a4', w: 100 }, { name: 'Uncommon', color: '#7fd1c4', w: 42 }, { name: 'Rare', color: '#7fb0ff', w: 15 }, { name: 'Elusive', color: '#c79bff', w: 5 }, { name: 'Legendary', color: '#ffc94d', w: 1.6 } ];
export const KINDS = { dry: { name: 'Dry fly', hint: 'floats' }, nymph: { name: 'Nymph', hint: 'sinks and drifts' }, streamer: { name: 'Streamer', hint: 'swims when you strip line' }, plug: { name: 'Plug', hint: 'wobbles when you strip line' } };
// like: how much each kind of fly suits it (0-1). size 1-5. flash 0-5. tone: colours it favours. hours: best window. care: valley care needed before it shows up
const F = (id, name, rar, waters, cm, price, like, size, flash, tone, hours, fight, note, o = {}) => ({ id, name, rar, waters, cm, price, like, size, flash, tone, hours, fight, note, care: [0, 0, 12, 45, 120][rar], ...o });
export const FISH = [
  F('rutilus_rutilus', 'Roach', 0, ['lake', 'marsh', 'river'], [12, 34], 6, { dry: .6, nymph: 1, streamer: .2, plug: .1 }, 1, 1, ['natural', 'dark'], [6, 20], .5, 'Red-eyed and easy-going. Travels in shoals over soft bottoms.'),
  F('perca_fluviatilis', 'Perch', 0, ['lake', 'river'], [14, 42], 8, { dry: .2, nymph: .7, streamer: 1, plug: .8 }, 2, 3, ['bright', 'natural'], [7, 19], .7, 'Striped, spiny and curious. Follows anything that flutters.'),
  F('salmo_trutta', 'Brown trout', 0, ['creek', 'river', 'falls', 'gorge'], [18, 72], 12, { dry: 1, nymph: .9, streamer: .5, plug: .2 }, 1, 0, ['natural', 'dark'], [5, 11], 1, 'The creek regular. Holds behind boulders and looks up.'),
  F('lepomis_macrochirus', 'Bluegill', 0, ['marsh', 'lake'], [10, 28], 7, { dry: .9, nymph: .8, streamer: .4, plug: .3 }, 1, 2, ['bright', 'natural'], [9, 20], .5, 'A sunny little disc of a fish that hits foam bugs hard.'),
  F('oreochromis_niloticus', 'Tilapia', 0, ['sea', 'river'], [18, 48], 9, { dry: .3, nymph: 1, streamer: .5, plug: .2 }, 2, 1, ['natural', 'pale'], [8, 18], .8, 'Grazes the warm brackish flats near Saltmouth.', { waters: ['sea'] }),
  F('oncorhynchus_mykiss', 'Rainbow trout', 1, ['river', 'creek', 'lake', 'falls'], [22, 78], 20, { dry: .9, nymph: .8, streamer: .7, plug: .3 }, 2, 2, ['bright', 'natural'], [6, 12], 1.3, 'Jumps first and thinks later. Loves riffles with air in them.'),
  F('thymallus_thymallus', 'Grayling', 1, ['creek', 'falls', 'gorge'], [20, 52], 22, { dry: 1, nymph: .9, streamer: .1, plug: 0 }, 1, 1, ['pale', 'natural'], [10, 17], .9, 'The lady of the stream, with a sail for a fin. Wants small flies.'),
  F('micropterus_salmoides', 'Largemouth bass', 1, ['marsh', 'lake'], [24, 66], 21, { dry: .4, nymph: .2, streamer: .9, plug: 1 }, 4, 3, ['dark', 'bright'], [17, 21], 1.4, 'Waits under lily pads for something big and careless.'),
  F('dicentrarchus_labrax', 'Sea bass', 1, ['sea'], [30, 88], 26, { dry: .1, nymph: .3, streamer: 1, plug: .9 }, 3, 4, ['pale', 'bright'], [5, 9], 1.5, 'Hunts the surf line where the river meets the tide.'),
  F('esox_lucius', 'Northern pike', 1, ['lake', 'marsh', 'river'], [45, 128], 30, { dry: 0, nymph: .1, streamer: 1, plug: 1 }, 5, 4, ['bright', 'pale'], [6, 16], 1.8, 'All teeth and patience. Strip fast, then hold on.'),
  F('cyprinus_carpio', 'Old koi', 2, ['marsh', 'lake'], [35, 90], 55, { dry: .7, nymph: 1, streamer: .1, plug: 0 }, 2, 0, ['natural', 'pale'], [12, 18], 1.7, 'Someone let them go a century ago. They have been thinking ever since.'),
  F('oncorhynchus_nerka', 'Sockeye salmon', 2, ['river', 'sea', 'gorge'], [45, 82], 60, { dry: .1, nymph: .6, streamer: 1, plug: .5 }, 3, 4, ['pink', 'bright'], [5, 10], 1.9, 'Runs up from Saltmouth on a rising river. Pink wakes it up.', { rain: 1.8 }),
  F('salvelinus_alpinus', 'Arctic char', 2, ['tarn', 'falls'], [24, 74], 58, { dry: .6, nymph: 1, streamer: .8, plug: .3 }, 2, 2, ['pink', 'bright'], [6, 12], 1.5, 'Orange as a coal under ice-cold water. Only High Tarn keeps many.'),
  F('amia_calva', 'Bowfin', 2, ['marsh'], [38, 88], 52, { dry: .1, nymph: .4, streamer: .9, plug: .9 }, 4, 1, ['dark', 'natural'], [19, 24], 1.9, 'Older than flowers. Gulps air among the reeds after sunset.'),
  F('lepisosteus_osseus', 'Longnose gar', 2, ['marsh', 'river'], [60, 150], 64, { dry: .1, nymph: 0, streamer: 1, plug: .6 }, 4, 5, ['pale', 'bright'], [12, 19], 1.7, 'A swimming knitting needle. Basks at the surface on hot afternoons.'),
  F('salmo_salar', 'Atlantic salmon', 2, ['river', 'gorge', 'sea'], [55, 125], 78, { dry: .4, nymph: .3, streamer: 1, plug: .5 }, 3, 3, ['bright', 'pink'], [5, 9], 2.2, 'The leaper. A thousand casts, they say. You may need fewer.', { rain: 1.6 }),
  F('channa_argus', 'Snakehead', 2, ['marsh'], [40, 98], 60, { dry: .6, nymph: 0, streamer: .8, plug: 1 }, 5, 1, ['dark', 'natural'], [20, 24], 2, 'Explodes on anything that crosses its pads at night.'),
  F('carassius_auratus', 'Runaway goldfish', 2, ['marsh', 'lake'], [10, 38], 48, { dry: 1, nymph: .8, streamer: 0, plug: 0 }, 1, 2, ['bright', 'pale'], [10, 17], .6, 'Free at last, and enormous for a goldfish.'),
  F('silurus_glanis', 'Wels catfish', 3, ['lake', 'river'], [90, 240], 140, { dry: 0, nymph: .4, streamer: 1, plug: .6 }, 5, 1, ['dark'], [21, 28], 2.7, 'Something moves in the deep end of Mirror Lake after dark.'),
  F('hucho_hucho', 'Huchen', 3, ['gorge'], [70, 148], 160, { dry: .1, nymph: .3, streamer: 1, plug: .8 }, 5, 3, ['natural', 'dark'], [4, 8], 2.8, 'The river tiger. One to a pool, and it knows every rock in it.'),
  F('polyodon_spathula', 'Paddlefish', 3, ['lake', 'river'], [80, 200], 150, { dry: .1, nymph: 1, streamer: .4, plug: 0 }, 1, 5, ['pale', 'bright'], [5, 20], 2.4, 'Feeds on almost nothing. Rises when rain dimples the water.', { rain: 4 }),
  F('neoceratodus_forsteri', 'Living-fossil lungfish', 3, ['gorge', 'tarn'], [60, 145], 155, { dry: 0, nymph: 1, streamer: .5, plug: .1 }, 3, 0, ['dark', 'natural'], [20, 27], 2.2, 'Has not changed in a hundred million years and sees no reason to.'),
  F('huso_huso', 'Beluga sturgeon', 4, ['sea', 'river'], [150, 420], 600, { dry: 0, nymph: 1, streamer: .8, plug: .2 }, 5, 2, ['pale', 'dark'], [4, 9], 3.6, 'The grandmother of the river. Bring the best line you can make.', { rain: 1.5 }),
  F('scleropages_formosus', 'Moon dragonfish', 4, ['marsh', 'tarn'], [50, 98], 560, { dry: 1, nymph: .1, streamer: .6, plug: .5 }, 3, 5, ['bright', 'pale'], [22, 27], 3, 'Scales like old coins. Comes up under the moon, and only for the kind.') ];
export const TRAPFISH = [
  { id: 'crayfish', name: 'Crayfish', prop: 'crayfish', price: 5, cm: [7, 14], w: 60, note: 'Snappy. Excellent with herbs.' },
  F('danio_rerio', 'Striped minnow', 0, ['creek', 'marsh', 'lake', 'river', 'falls', 'gorge', 'tarn'], [3, 6], 3, {}, 1, 0, [], [0, 24], 0, 'A flicker in the shallows. Only a trap is quick enough.', { trap: true, w: 60 }),
  F('melanotaenia_boesemani', 'Rainbowfish', 2, ['marsh', 'lake', 'tarn'], [6, 12], 40, {}, 1, 0, [], [0, 24], 0, 'Half dusk, half sunrise. Turns up in willow traps now and then.', { trap: true, w: 7 }) ];
export const BY = Object.fromEntries([...FISH, ...TRAPFISH].map(f => [f.id, f]));
export const LOG = [...FISH, ...TRAPFISH.slice(1)];

export const MATS = { wood: { name: 'Driftwood', icon: 'log' }, stone: { name: 'River stone', icon: 'boulder' }, reed: { name: 'Reed', icon: 'cattail' }, feather: { name: 'Feather', icon: 'feather' }, herb: { name: 'Meadow herb', icon: 'fern' }, mushroom: { name: 'Mushroom', icon: 'mushroom' }, berry: { name: 'Berries', icon: 'berry' } };

export const COLORS = [ { id: 'olive', hex: 0x6b7b3a, tone: 'natural' }, { id: 'tan', hex: 0xb8925a, tone: 'natural' }, { id: 'rust', hex: 0xa04a22, tone: 'natural' }, { id: 'black', hex: 0x22242a, tone: 'dark' }, { id: 'claret', hex: 0x5a1a2c, tone: 'dark' }, { id: 'cream', hex: 0xefe6cf, tone: 'pale' }, { id: 'silver', hex: 0xb9c6cf, tone: 'pale' }, { id: 'yellow', hex: 0xf2c62e, tone: 'bright' }, { id: 'chartreuse', hex: 0xa8dc2c, tone: 'bright' }, { id: 'orange', hex: 0xf5792a, tone: 'bright' }, { id: 'blue', hex: 0x3a7fd0, tone: 'bright' }, { id: 'pink', hex: 0xf06a9c, tone: 'pink' } ];
// float adds up: above zero it stays on top. swim: life when stripped
export const PARTS = {
  hook: [ { id: 'fine', name: 'Fine #16', size: 1, float: 1, cost: 0 }, { id: 'classic', name: 'Classic #10', size: 2, float: 0, cost: 0 }, { id: 'long', name: 'Long shank #6', size: 3, float: -1, swim: 1, cost: 60 }, { id: 'heavy', name: 'Big water 2/0', size: 4, float: -2, swim: 1, cost: 180 } ],
  body: [ { id: 'fur', name: 'Dubbed fur', float: 0, cost: 0 }, { id: 'herl', name: 'Peacock herl', float: -1, flash: 1, cost: 0 }, { id: 'foam', name: 'Foam', float: 4, size: 1, cost: 50 }, { id: 'tinsel', name: 'Tinsel', float: -1, flash: 3, swim: 1, cost: 90 }, { id: 'strip', name: 'Fur strip', float: -2, size: 1, swim: 3, cost: 120 }, { id: 'balsa', name: 'Balsa minnow', float: 1, size: 1, flash: 2, swim: 3, plug: true, cost: 260 } ],
  wing: [ { id: 'none', name: 'No wing', cost: 0 }, { id: 'hackle', name: 'Stiff hackle', float: 2, cost: 0 }, { id: 'mallard', name: 'Mallard wing', float: 1, swim: 1, cost: 40 }, { id: 'deer', name: 'Deer hair', float: 3, size: 1, cost: 80 }, { id: 'marabou', name: 'Marabou', float: -1, swim: 3, size: 1, cost: 110 }, { id: 'flashw', name: 'Flash wing', float: 0, flash: 2, swim: 1, cost: 170 } ],
  head: [ { id: 'thread', name: 'Thread', cost: 0 }, { id: 'brass', name: 'Brass bead', float: -2, flash: 1, cost: 30 }, { id: 'tungsten', name: 'Tungsten bead', float: -4, cost: 130 }, { id: 'eyes', name: 'Painted eyes', float: 0, flash: 1, swim: 1, size: 1, cost: 150 } ] };
export const PARTNAME = { hook: 'Hook', body: 'Body', wing: 'Wing', head: 'Head' };
export function lureStats(l) {
  const p = Object.keys(PARTS).map(k => PARTS[k].find(q => q.id === l[k])), sum = k => p.reduce((a, q) => a + (q[k] || 0), 0), float = sum('float'), swim = sum('swim'), plug = p.some(q => q.plug);
  const kind = plug ? 'plug' : swim >= 3 ? 'streamer' : float > 0 ? 'dry' : 'nymph'; return { kind, float: kind === 'dry' || plug && float > -2, sink: Math.max(0, -float), size: Math.min(5, Math.max(1, sum('size'))), flash: Math.min(5, sum('flash')), swim, tones: [COLORS[l.c1].tone, COLORS[l.c2].tone] };
}
export function match(f, s) {
  const tone = f.tone.includes(s.tones[0]) ? 1 : f.tone.includes(s.tones[1]) ? .8 : .45; return (f.like[s.kind] || 0) * (1 - Math.min(.75, Math.abs(f.size - s.size) * .22)) * (1 - Math.min(.5, Math.abs(f.flash - s.flash) * .11)) * tone;
}
export function lureName(l) {
  const s = lureStats(l), a = { olive: 'Olive', tan: 'Sandy', rust: 'Rusty', black: 'Midnight', claret: 'Claret', cream: 'Pale', silver: 'Silver', yellow: 'Butter', chartreuse: 'Lime', orange: 'Ember', blue: 'Kingfisher', pink: 'Blush' }[COLORS[l.c1].id];
  const b = s.kind === 'dry' ? { hackle: 'Dun', mallard: 'Drake', deer: 'Caddis', none: l.body === 'foam' ? 'Beetle' : 'Midge' }[l.wing] || 'Sedge' : s.kind === 'nymph' ? { brass: 'Beadhead', tungsten: 'Bomber', eyes: 'Glancer', thread: 'Nymph' }[l.head] : s.kind === 'streamer' ? { marabou: 'Leech', flashw: 'Sparkler', mallard: 'Minnow', deer: 'Muddler' }[l.wing] || 'Zonker' : 'Wobbler'; return `${a} ${b}`;
}
export const TIE = { feather: 1, reed: 1 };      // makes three
export const START = [ { hook: 'classic', body: 'fur', wing: 'hackle', head: 'thread', c1: 1, c2: 2, n: 6 }, { hook: 'classic', body: 'herl', wing: 'none', head: 'thread', c1: 0, c2: 3, n: 6 } ];

export const GEAR = {
  rod: { name: 'Rod', tiers: [ { name: 'Willow switch', cost: 0, cast: 15, power: 1, prop: 'rod1' }, { name: 'River glass', cost: 120, cast: 19, power: 1.35, prop: 'rod2' }, { name: 'Graphite five-weight', cost: 420, cast: 24, power: 1.8, prop: 'rod3' }, { name: 'Split cane', cost: 1200, cast: 28, power: 2.4, prop: 'rod4' }, { name: 'Ember heirloom', cost: 3200, cast: 34, power: 3.3, prop: 'rod5' } ], say: t => `Casts ${t.cast} m, power ${t.power}` },
  reel: { name: 'Reel', tiers: [ { name: 'Clicker', cost: 0, v: 1 }, { name: 'Disc drag', cost: 160, v: 1.35 }, { name: 'Large arbor', cost: 620, v: 1.75 }, { name: 'River king', cost: 1900, v: 2.3 } ], say: t => `Winds in ${Math.round(t.v * 100 - 100)}% faster than the Clicker` },
  line: { name: 'Line', tiers: [ { name: 'Cotton', cost: 0, v: 1 }, { name: 'Waxed silk', cost: 100, v: 1.4 }, { name: 'Braided core', cost: 480, v: 2 }, { name: 'Spider silk', cost: 1700, v: 3 } ], say: t => `Holds ${t.v} times the strain of cotton` },
  waders: { name: 'Waders', tiers: [ { name: 'Bare feet', cost: 0, v: .55 }, { name: 'Hip boots', cost: 90, v: .85 }, { name: 'Chest waders', cost: 380, v: 1.25 } ], say: t => `Wade ${Math.round(t.v * 100)} cm deep` },
  creel: { name: 'Creel', tiers: [ { name: 'Wicker creel', cost: 0, v: 8 }, { name: 'Canvas pack', cost: 110, v: 16 }, { name: 'Guide pack', cost: 520, v: 32 } ], say: t => `Holds ${t.v} fish` },
  glasses: { name: 'Glasses', tiers: [ { name: 'None', cost: 0, v: 0 }, { name: 'Polarised lenses', cost: 220, v: .6 }, { name: 'Amber lenses', cost: 900, v: 1 } ], say: t => t.v ? 'Cut glare to see fish below the surface' : 'Glare hides the fish' } };

// place: 'land' or 'water' (shallows). use: what happens when you walk up to it
export const BUILD = [
  { id: 'trap', name: 'Willow trap', prop: 'basket', scale: 1.5, cost: { reed: 4, wood: 1 }, place: 'water', use: 'trap', note: 'Set it in shallow water, come back later.' },
  { id: 'firepit', name: 'Campfire', prop: 'firepit', cost: { wood: 4, stone: 4 }, use: 'cook', fire: .35, note: 'Cook here. Warm light at night.' },
  { id: 'tent', name: 'Tent', prop: 'tent', scale: .8, cost: { reed: 8, wood: 6, coin: 40 }, use: 'rest', camp: true, note: 'Rest, and travel back from the map.' },
  { id: 'bench', name: 'Fly bench', prop: 'workbench', cost: { wood: 8, coin: 30 }, use: 'tie', note: 'Tie flies anywhere you put it.' },
  { id: 'smoker', name: 'Smoking rack', prop: 'rackpole', cost: { wood: 10, stone: 6, coin: 80 }, use: 'smoke', fire: .1, note: 'Smoked fish sells for far more.' },
  { id: 'lantern', name: 'Lantern', prop: 'lantern', scale: 1.7, cost: { stone: 2, coin: 15 }, light: .55, note: 'Lights itself at dusk.' },
  { id: 'rocker', name: 'Porch chair', prop: 'rocker', cost: { wood: 5 }, use: 'sit', note: 'Sit and let the evening pass.' },
  { id: 'picnic', name: 'Picnic table', prop: 'picnic', cost: { wood: 8 }, use: 'sit', note: 'Room for a friend.' },
  { id: 'birdhouse', name: 'Bird house', prop: 'birdhouse', post: 1.6, cost: { wood: 3, reed: 2 }, care: 4, note: 'Birds leave feathers here. Adds 4 care.', use: 'feathers' },
  { id: 'fence', name: 'Fence', prop: 'fence', cost: { wood: 2 }, note: 'Two metres of tidy.' },
  { id: 'signpost', name: 'Signpost', prop: 'signpost', cost: { wood: 3 }, camp: true, note: 'Marks a spot you can travel back to.' },
  { id: 'logpile', name: 'Log pile', prop: 'logpile', cost: { wood: 4 }, note: 'Looks like winter is handled.' },
  { id: 'crate', name: 'Crate', prop: 'crate', cost: { wood: 3 }, note: 'Good for stacking.' },
  { id: 'flowers', name: 'Flower bed', prop: 'flowerbed', cost: { herb: 3, stone: 2 }, care: 1, note: 'Adds 1 care.' },
  { id: 'dock', name: 'Dock', prop: 'dock', cost: { wood: 16, stone: 6, coin: 60 }, place: 'shore', deck: 1.4, note: 'Walk out over deeper water.' },
  { id: 'canoe', name: 'Canoe', prop: 'canoe', cost: { wood: 22, reed: 8, coin: 150 }, place: 'float', use: 'boat', note: 'Paddle anywhere there is water.' },
  { id: 'telescope', name: 'Telescope', prop: 'telescope', cost: { coin: 260, stone: 4 }, use: 'scope', note: 'Tells you which rare fish are moving, and where.' },
  { id: 'gazebo', name: 'Gazebo', prop: 'gazebo', cost: { wood: 24, stone: 12, coin: 200 }, care: 2, note: 'For rain-watching. Adds 2 care.' },
  { id: 'well', name: 'Stone well', prop: 'well', cost: { stone: 24, wood: 6, coin: 180 }, care: 5, note: 'Clean water for the valley. Adds 5 care.' },
  { id: 'pond', name: 'Koi tub', prop: 'cauldron', scale: 1.2, cost: { stone: 14, coin: 140 }, use: 'pond', note: 'Keep one catch here to admire.' },
  { id: 'campcar', name: 'Caravan', prop: 'campcar', cost: { coin: 700, wood: 10 }, use: 'rest', camp: true, light: 1.6, note: 'Sleep anywhere in comfort.' },
  { id: 'cabin', name: 'Lake cabin', prop: 'cabin', cost: { wood: 50, stone: 30, coin: 600 }, use: 'rest', camp: true, light: 2, note: 'A proper roof. Waking here gives you a full day of steady hands.' },
  { id: 'windmill', name: 'Windmill', prop: 'windmill', cost: { wood: 70, stone: 80, coin: 1800 }, care: 15, camp: true, note: 'Seen from across the valley. Adds 15 care.' },
  { id: 'lodge', name: 'Anglers’ lodge', prop: 'lodge', cost: { wood: 120, stone: 90, coin: 4000 }, use: 'rest', camp: true, light: 3, care: 10, note: 'The end of the road, in the good way. Adds 10 care.' } ];
export const BUILDS = Object.fromEntries(BUILD.map(b => [b.id, b]));

export const BUFFS = { steady: { name: 'Steady hands', say: 'Line strain builds slowly' }, lucky: { name: 'Lucky', say: 'Rare fish are bolder' }, night: { name: 'Night eyes', say: 'Fish glow faintly in the dark' }, quick: { name: 'Spring in your step', say: 'Walk and run faster' }, silver: { name: 'Silver tongue', say: 'The market pays a third more' } };
export const DISHES = [
  { id: 'trout', name: 'Herb-grilled fish', need: { fish: 1, herb: 1 }, buff: ['steady'], mins: 6, icon: 'pan' }, { id: 'berry', name: 'Berry-glazed fillet', need: { fish: 1, berry: 2 }, buff: ['lucky'], mins: 6, icon: 'pan' },
  { id: 'chowder', name: 'Mushroom chowder', need: { fish: 1, mushroom: 2 }, buff: ['night'], mins: 8, icon: 'pot' }, { id: 'boil', name: 'Crayfish boil', need: { crayfish: 3, herb: 1 }, buff: ['quick', 'silver'], mins: 8, icon: 'pot' },
  { id: 'stew', name: 'River-to-sea stew', need: { fish: 3, mushroom: 1, berry: 1, herb: 1 }, buff: ['steady', 'lucky', 'night', 'quick'], mins: 10, icon: 'cauldron' } ];
export const CARE = [ { at: 0, name: 'Quiet valley', say: 'Release fish and look after the banks. The valley notices.' }, { at: 12, name: 'Stirring', say: 'Rare fish are moving again.' }, { at: 45, name: 'Waking', say: 'Otters are back, and elusive fish with them.' }, { at: 120, name: 'Thriving', say: 'Legends have been seen in the marsh and at Saltmouth.' }, { at: 220, name: 'In full song', say: 'The valley is as it was. Golden fish turn up more often.' } ];
