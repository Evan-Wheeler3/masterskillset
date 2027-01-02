// Everything the game is made of, in numbers and words. How it plays is in game.js, the ground is in ground.js, the water in sea.js.
export const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// chip: breaks out whole pieces: 1 smooth, 2 crumbly, 3 split like rock. Then r is the size of a piece. Otherwise r is how round a bite is and dig how deep.
// rate: bites per second. power: against how hard the ground is. how: which movement the hands make
const T = (id, name, line, how, r, rate, dig, power, cost, reach = 2.9, chip = 0) => ({ id, name, line, how, r, rate, dig, power, cost, reach, chip });
export const TOOLS = [
  T('hands', 'Bare hands', 'Free. You were born with them.', 'scoop', .15, .9, .09, 1, 0, 2.9, 2),
  T('spoon', 'Wooden spoon', 'Dishwasher safe.', 'scoop', .18, .9, .12, 2, 16, 2.9, 1),
  T('bigspoon', 'Big spoon', 'The same spoon, but big.', 'scoop', .22, .85, .15, 3.2, 70, 2.9, 1),
  T('trowel', 'Garden trowel', 'Finally, something made for this.', 'stab', .25, .9, .17, 5.5, 260, 2.9, 2),
  T('shovel', 'Spade', 'Florida hates this one.', 'scoop', .32, .7, .24, 10, 900, 2.9, 2),
  T('pickaxe', 'Pickaxe', 'For when the state says no.', 'swing', .38, .75, .25, 20, 3400, 2.9, 3),
  T('hugespoon', 'Enormous spoon', 'Nobody asked for this. It works.', 'scoop', .55, .6, .42, 36, 8000, 3.3, 1),
  T('dynamite', 'Dynamite', 'Legal here. For now.', 'throw', 1.3, .4, 1, 75, 17000, 9),
  T('digger', 'Digger arm', 'Just the arm. The rest is extra.', 'scoop', 1.3, .5, .8, 150, 30000, 4.2),
];
// They dig for themselves and leave the money at the stand. each: dollars per second
export const HELPERS = [
  { id: 'dog', name: 'Dog', line: 'Comes with you. Very against Florida', cost: 90, each: .35 }, { id: 'mole', name: 'Mole', line: 'Used to live in Tampa', cost: 700, each: 2.4 }, { id: 'bot', name: 'Dig robot', line: 'Was told this is Ohio', cost: 5200, each: 16 },
];
export const GEAR = [
  { id: 'bag', name: 'Bigger bag', line: 'Holds 40% more dirt', cost: 9, grow: 2.3, max: 12 },
  { id: 'arms', name: 'Stronger arms', line: 'Digs 12% harder', cost: 15, grow: 2, max: 20 },
  { id: 'pace', name: 'Faster digging', line: '6% more digs per second', cost: 25, grow: 2.4, max: 10 },
  { id: 'price', name: 'Sales talk', line: 'Everything sells for 12% more', cost: 20, grow: 2.1, max: 20 },
  { id: 'boots', name: 'Flip-flops', line: 'Walk faster, jump higher', cost: 30, grow: 3, max: 6 },
];
// What you dig through, from the Atlantic to the Gulf. x: where each ends. hard: compared with the power of a tool. worth: dollars for a kilo
const L = (id, name, x, hard, worth) => ({ id, name, x, hard, worth });
export const LAYERS = [L('sand', 'Atlantic beach', 41, 1.1, .05), L('mud', 'Swamp', 19, 2.4, .1), L('clay', 'Red clay', -6, 6, .24), L('stone', 'Limestone', -33, 19, .6), L('shell', 'Gulf beach', -99, 30, 1.3)];
export const layerOf = x => LAYERS.findIndex(l => x > l.x);
// Small things in the ground: [name, colour, worth in kilos of dirt, a lump rather than a crystal]
export const ORES = [{ name: 'Seashell', color: '#f3d9c6', worth: 7, metal: 1 }, { name: 'Golf ball', color: '#fdfdf8', worth: 16, metal: 1 }, { name: 'Doubloon', color: '#ffc62e', worth: 60, metal: 1 }];
// What the world has to say about it, by how much is done
export const NEWS = [
  [.004, 'The ocean is following you', 'Keep going'], [.02, 'Florida man digs hole', 'Nobody is surprised'], [.06, 'Georgia offers snacks', 'And moral support'], [.12, 'Florida notices a draft', ''], [.2, 'Alligators now commuting', 'Your canal is on their way'],
  [.3, 'Mapmakers told to wait', 'They used pen'], [.4, 'Florida feels a wobble', 'Blames Ohio'], [.5, 'Half deleted', 'Hanging on by the panhandle'], [.62, 'Theme parks deny drifting', 'The mouse has no comment'], [.75, 'Cuba asks how big it is', 'And when it arrives'], [.88, 'Florida starts to creak', 'Everyone hears it'], [.96, 'Stand on the Georgia side', 'Trust me'],
];
// Finds: each new one makes everything sell for 5% more, for good. [id, name, line, shape, colour]
export const FINDS = [['duck', 'Pool duck', 'Escaped from a resort.', 'duck', '#f5c92c'], ['gnome', 'Retired gnome', 'Moved here for the weather.', 'gnome', '#b5483c'], ['key', 'Rental car key', 'They are still charging him.', 'key', '#c9ccd1'], ['tooth', 'Gator tooth', 'The owner wants it back.', 'cone', '#efe6cf'], ['remote', 'Hotel remote', 'So that is where it went.', 'box', '#26282c'], ['cap', 'Bottle cap', 'Spring break, 1998.', 'disc', '#c8372d'], ['bone', 'A bone', 'Do not ask.', 'bone', '#e9dfc4'], ['coin', 'Theme park token', 'Worth one churro.', 'disc', '#d9a441'], ['spoon2', 'Somebody else’s spoon', 'You are not the first to try.', 'spoon', '#d5d8dd'], ['conch', 'Conch', 'You can hear Georgia in it.', 'spiral', '#eebfa0']].map(([id, name, line, shape, color]) => ({ id, name, line, shape, color }));
const UNITS = ['', 'K', 'M', 'B', 'T'];
export const short = n => { if (n < 1000) return n < 10 && n % 1 ? n.toFixed(1) : String(Math.floor(n)); const e = Math.min(UNITS.length - 1, Math.floor(Math.log10(n) / 3)), v = n / 1000 ** e; return (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : v.toFixed(0)) + UNITS[e]; };
export const share = p => p >= 1 ? '100%' : `${(Math.floor(p * 1000) / 10).toFixed(1)}%`;
