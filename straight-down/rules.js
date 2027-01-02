// Everything the game is made of, in numbers and words. How it plays is in game.js, the ground is in ground.js.
export const CENTRE = 6371000;
export const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// chip: breaks out whole pieces: 1 smooth, 2 crumbly, 3 split like rock. Then r is the size of a piece, and dig does nothing.
// r: how round a bite is, in metres. rate: bites per second. dig: how deep one bite goes in ground that is soft enough. power: against how hard the rock is. how: which movement the hands make
const T = (id, name, line, how, r, rate, dig, power, cost, reach = 2.9, chip = 0) => ({ id, name, line, how, r, rate, dig, power, cost, reach, chip });
export const TOOLS = [
  T('hands', 'Bare hands', 'Free. You were born with them.', 'scoop', .14, .7, .09, 1, 0, 2.9, 2),
  T('stick', 'A stick', 'From the floor. Still costs money.', 'stab', .15, .8, .1, 1.5, 14, 2.9, 2),
  T('spoon', 'Wooden spoon', 'Dishwasher safe.', 'scoop', .17, .75, .12, 2.1, 30, 2.9, 1),
  T('bigspoon', 'Big spoon', 'The same spoon, but big.', 'scoop', .2, .72, .15, 3.2, 50, 2.9, 1),
  T('trowel', 'Garden trowel', 'Finally, something made for this.', 'stab', .22, .8, .17, 5, 95, 2.9, 2),
  T('shovel', 'Spade', 'Older than writing. Still no manual.', 'scoop', .3, .6, .24, 9, 190, 2.9, 2),
  T('pickaxe', 'Pickaxe', 'For when the ground says no.', 'swing', .35, .65, .25, 18, 750, 2.9, 3),
  T('hugespoon', 'Enormous spoon', 'Nobody asked for this. It works.', 'scoop', .5, .5, .38, 32, 3800, 3.3, 1),
  T('jackhammer', 'Jackhammer', 'The neighbours know now.', 'drill', .27, 4, .055, 60, 80000, 2.9, 3),
  T('auger', 'Petrol auger', 'A corkscrew with opinions.', 'drill', .37, 5, .07, 120, 450000, 2.9, 2),
  T('dynamite', 'Dynamite', 'Throw it and look interested.', 'throw', 1.5, .35, 1, 260, 3e6, 9),
  T('digger', 'Digger arm', 'Just the arm. The rest is extra.', 'scoop', 1.35, .45, .7, 480, 6e7, 4.2),
  T('borer', 'Tunnel borer', 'Made for trains.', 'press', 1.35, 5, .11, 950, 4e8, 3.6),
  T('laser', 'Mantle laser', 'Do not look at it. Or near it.', 'beam', 1, 6, .1, 2000, 1.5e9, 14),
  T('vacuum', 'Earth vacuum', 'Literally sucks up the planet.', 'suck', 1.6, 5, .16, 4200, 4e9, 6),
  T('blackhole', 'Black hole on a stick', 'The stick is for safety.', 'suck', 2.1, 5, .22, 9000, 9e9, 7),
  T('finalspoon', 'The Spoon', 'It was always going to be the spoon.', 'scoop', 2.8, .7, 1.5, 20000, 2e10, 6),
];
// They dig for themselves and leave the money at camp. each: dollars per second
export const HELPERS = [
  { id: 'worm', name: 'Worm', line: 'Trying its best', cost: 42, each: .25 }, { id: 'mole', name: 'Mole', line: 'Does this for fun', cost: 630, each: 3 }, { id: 'dog', name: 'Dog', line: 'Comes with you. Looking for one specific bone', cost: 8400, each: 32 },
  { id: 'bot', name: 'Dig robot', line: 'Has asked what happens afterwards', cost: 130000, each: 380 }, { id: 'rig', name: 'Drilling rig', line: 'Comes with its own weather', cost: 2.1e6, each: 5200 }, { id: 'sun', name: 'Pocket sun', line: 'Keep away from the worms', cost: 4.2e7, each: 84000 },
];
export const GEAR = [
  { id: 'bag', name: 'Bigger bag', line: 'Holds 35% more ore', cost: 14, grow: 2.35, max: 14 },
  { id: 'arms', name: 'Stronger arms', line: 'Digs 12% harder', cost: 21, grow: 1.9, max: 30 },
  { id: 'pace', name: 'Faster digging', line: '5% more digs per second', cost: 42, grow: 2.6, max: 12 },
  { id: 'price', name: 'Sales talk', line: 'Everything sells for 12% more', cost: 35, grow: 2.1, max: 30 },
  { id: 'boots', name: 'Boots', line: 'Walk faster, jump higher', cost: 56, grow: 3.4, max: 8 },
  { id: 'scan', name: 'Ore scanner', line: 'See ore through the ground, 1.5 m further', cost: 84, grow: 2.9, max: 10 },
  { id: 'jet', name: 'Jetpack', line: 'Hold jump to fly. More fuel each time', cost: 630, grow: 4, max: 8 },
  { id: 'lamp', name: 'Head lamp', line: 'Brighter and wider', cost: 49, grow: 3.2, max: 6 },
];

// Real layers and real depths. y: where each begins in the ground you walk in. from: where that is in the real Earth, in metres
// hard: compared with the power of a tool. worth: dollars for one piece of its common ore
const L = (id, name, y, from, hard, worth) => ({ id, name, y, from, hard, worth });
export const LAYERS = [
  L('topsoil', 'Topsoil', 0, 0, 1.2, 1), L('clay', 'Clay', -2, 2, 1.9, 2), L('gravel', 'Gravel', -6, 8, 5, 5), L('limestone', 'Limestone', -12, 40, 17, 14), L('granite', 'Granite', -23, 800, 85, 48),
  L('basalt', 'Basalt', -38, 12500, 440, 180), L('upper', 'Upper mantle', -54, 35000, 2200, 750), L('lower', 'Lower mantle', -77, 660000, 13700, 3400), L('outer', 'Outer core', -104, 2890000, 92000, 16000), L('inner', 'Inner core', -131, 5150000, 440000, 80000),
];
const KNOTS = [...LAYERS.map(l => [-l.y, l.from]), [157, CENTRE]];
// From a height in the ground to a depth in the real Earth. True to scale for the first 2 metres, then faster and faster
export function real(y) { const d = -y; if (d <= 0) return 0; if (d <= 2) return d; let i = 2; while (i < KNOTS.length - 1 && d > KNOTS[i][0]) i++; const [a, x] = KNOTS[i - 1], [b, z] = KNOTS[i]; return Math.min(CENTRE, x * (z / x) ** ((d - a) / (b - a))); }
export const layerOf = y => { let i = LAYERS.length - 1; while (i && y > LAYERS[i].y) i--; return i; };
// Each layer has a common, a better and a rare ore. [name, colour, value, a lump rather than a crystal]
const O = (name, color, worth, metal = 0) => ({ name, color, worth, metal });
export const ORES = [
  [O('Flint', '#8b94a3', 1, 1), O('Coal', '#22242b', 2, 1), O('Copper', '#d9763a', 7, 1)], [O('Coal', '#22242b', 1, 1), O('Copper', '#d9763a', 2, 1), O('Silver', '#dfe5ec', 7, 1)], [O('Copper', '#d9763a', 1, 1), O('Iron', '#9a5a48', 2, 1), O('Gold', '#ffc62e', 7, 1)],
  [O('Iron', '#9a5a48', 1, 1), O('Silver', '#dfe5ec', 2, 1), O('Gold', '#ffc62e', 7, 1)], [O('Silver', '#dfe5ec', 1, 1), O('Gold', '#ffc62e', 2, 1), O('Ruby', '#e0183c', 7)], [O('Gold', '#ffc62e', 1, 1), O('Ruby', '#e0183c', 2), O('Sapphire', '#2b62ff', 7)],
  [O('Peridot', '#a4e03a', 1), O('Sapphire', '#2b62ff', 2), O('Diamond', '#d6f6ff', 7)], [O('Diamond', '#d6f6ff', 1), O('Platinum', '#f0eee6', 2, 1), O('Iridium', '#a9b6ff', 7, 1)], [O('Platinum', '#f0eee6', 1, 1), O('Iridium', '#a9b6ff', 2, 1), O('Liquid gold', '#ffdf70', 7, 1)], [O('Iridium', '#a9b6ff', 1, 1), O('Star iron', '#fff6dd', 2, 1), O('Core crystal', '#ff9df2', 7)],
];
// Places people have really been, or things that are really down there
export const MARKS = [
  [.3, 'Deep enough to plant a tulip'], [1.8, 'Six feet under'], [4, 'Deeper than a swimming pool'], [12, 'A nuclear bunker'], [60, 'Deepest swimming pool, Dubai'], [105, 'Deepest metro station, Kyiv'],
  [330, 'The Eiffel Tower would fit'], [828, 'The Burj Khalifa would fit'], [2200, 'Deepest cave, Georgia'], [4000, 'Deepest gold mine, South Africa'], [10935, 'Deepest point of the sea'], [12262, 'Deepest hole ever drilled, Russia'],
  [35000, 'Through the crust'], [100000, 'As deep as space is high'], [410000, 'The rock itself changes shape'], [660000, 'Lower mantle'], [1500000, 'Deeper than France is long'], [2890000, 'Liquid iron'], [5150000, 'Solid iron, hot as the Sun’s surface'], [CENTRE, 'The centre of the Earth'],
];
// Finds: [id, name, line, shape, colour, first layer, last layer]. Each new one makes everything sell for 5% more, for good
export const FINDS = [
  ['cap', 'Bottle cap', 'Worth one bottle cap.', 'disc', '#c8372d', 0, 1], ['duck', 'Rubber duck', 'It has seen things.', 'duck', '#f5c92c', 0, 3], ['bone', 'A bone', 'The dog may not know.', 'bone', '#e9dfc4', 0, 2], ['key', 'Car key', 'Somewhere a car is waiting.', 'key', '#c9ccd1', 0, 2],
  ['coin', 'Roman coin', 'Still not accepted anywhere.', 'disc', '#d9a441', 1, 3], ['gnome', 'Garden gnome', 'Buried face down. On purpose.', 'gnome', '#b5483c', 1, 4], ['remote', 'TV remote', 'So that is where it went.', 'box', '#26282c', 1, 3],
  ['ammonite', 'Ammonite', '150 million years old. Looks good for it.', 'spiral', '#a98f6a', 2, 4], ['skull', 'Dinosaur tooth', 'The owner is further down.', 'cone', '#efe6cf', 2, 4], ['amber', 'Amber', 'Do not read anything into the mosquito.', 'gem', '#e8901e', 2, 4],
  ['gold', 'Gold nugget', 'The reason most people stop here.', 'lump', '#f5c02c', 3, 5], ['spoon2', 'Somebody else’s spoon', 'You are not the first.', 'spoon', '#d5d8dd', 3, 6], ['quartz', 'Quartz', 'Good for clocks and feelings.', 'gem', '#e9e2f5', 4, 5],
  ['garnet', 'Garnet', 'Common down here. Do not tell anyone.', 'gem', '#b3203a', 4, 6], ['drillbit', 'Russian drill bit', 'From the deepest hole ever drilled. Until now.', 'cone', '#8f979e', 5, 6], ['diamond', 'Diamond', 'Made right here, at 150 km.', 'gem', '#c8f2ff', 6, 7],
  ['ringwood', 'Ringwoodite', 'Blue, and full of water.', 'gem', '#2f56e0', 6, 7], ['planet', 'Piece of another planet', 'It hit us 4.5 billion years ago.', 'lump', '#7b5aa6', 7, 8], ['receipt', 'A receipt', 'For a spoon. Dated tomorrow.', 'box', '#f4f1e8', 7, 9], ['crystal', 'Iron crystal', 'Grew for a billion years. Yours now.', 'gem', '#ffd9a0', 8, 9],
].map(([id, name, line, shape, color, from, to]) => ({ id, name, line, shape, color, from, to }));

const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No'];
export const short = n => { if (n < 1000) return n < 10 && n % 1 ? n.toFixed(1) : String(Math.floor(n)); const e = Math.min(UNITS.length - 1, Math.floor(Math.log10(n) / 3)), v = n / 1000 ** e; return (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : v.toFixed(0)) + UNITS[e]; };
export const deep = m => m < 10 ? `${m.toFixed(2)} m` : m < 1000 ? `${m.toFixed(1)} m` : m < 1e5 ? `${(m / 1000).toFixed(2)} km` : `${Math.floor(m / 1000).toLocaleString('en')} km`;
