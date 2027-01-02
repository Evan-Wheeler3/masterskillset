// Everything the game is made of, in numbers and words. How it plays is in game.js, the ground is in ground.js, the water in sea.js.
export const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// chip: breaks out whole pieces: 1 smooth, 2 crumbly, 3 split like rock. Then r is the size of a piece. Otherwise r is how round a bite is and dig how deep.
// rate: bites per second. power: against how hard the ground is. how: which movement the hands make
// ---- The five chapters. The strip you walk on is always about 100 steps long, but you grow, so each chapter it stands for more of the real border.
// tall and than: in American and in metric words. scale: one step of yours in real metres. goal: how many real metres of border are gone at the end. Everything about size, weight and distance follows from these.
// The border is 797 km long, measured from the US Census map (make-map.py). Much of its eastern part is the St. Marys River. You dig it anyway
export const BORDER_M = 797e3, LENGTH = 92;
const S = (name, scale, tall, than, intro, layers, news) => ({ name, scale, goal: 0, tall, than, intro, layers, news });
const L = (id, name, x, hard, worth) => ({ id, name, x, hard, worth });
export const STAGES = [
  S('One person', 1, ['6 feet', '1.8 metres'], ['The border is 495 miles long. You have a hand', 'The border is 797 kilometres long. You have a hand'], 'Atlantic beach, mile 0',
    [L('sand', 'Dry sand', 38, 1.1, .05), L('mud', 'Wet sand', 23, 2, .09), L('mud', 'Marsh', 4, 3.4, .15), L('clay', 'Clay', -18, 6, .25), L('shell', 'Old shells', -99, 9, .4)],
    [[.01, 'The ocean is following you', 'Keep going'], [.15, 'Florida man digs hole', 'Nobody is surprised'], [.35, 'Lifeguard asks what you are doing', 'You say: gardening'], [.6, 'Georgia offers snacks', 'And moral support'], [.85, 'At this pace: centuries', 'Georgia has an idea. It is a peach']]),
  S('Giant', 10, ['59 feet', '18 metres'], ['As tall as a six-storey building'], 'Still the beach. It just looks smaller',
    [L('sand', 'Beach', 36, 1.2, .05), L('sand', 'Dunes', 20, 2, .09), L('mud', 'Salt marsh', 0, 3.4, .15), L('clay', 'Somebody’s garden', -20, 6, .25), L('stone', 'Parking lot', -99, 9.5, .4)],
    [[.12, 'Giant seen at beach', 'Parking now free'], [.3, 'Homeowners’ association writes letter', 'Your canal is the wrong colour'], [.5, 'Alligators now commuting', 'Your canal is on their way'], [.7, 'Local man claims he dug it', 'He sells tickets'], [.9, 'You can see I-95 from here', 'It can see you too']]),
  S('Landmark', 100, ['590 feet', '180 metres'], ['Taller than the highest hill in Florida. It is 345 feet', 'Taller than the highest hill in Florida. It is 105 metres'], 'The dog has its own weather now',
    [L('sand', 'Coast', 36, 1.2, .05), L('mud', 'Marsh', 18, 2, .09), L('clay', 'Suburbs', -2, 3.6, .15), L('mud', 'Pine swamp', -22, 6, .25), L('stone', 'Limestone', -99, 9.5, .4)],
    [[.12, 'Navy asks you to move', 'You say: in a minute'], [.3, 'Florida notices a draft', ''], [.5, 'Mapmakers told to wait', 'They used pen'], [.7, 'Pilots asked to fly round you', 'You wave. Do not wave'], [.9, 'Governor calls', 'You were holding a hotel']]),
  S('Weather', 1000, ['5,900 feet', '1.8 kilometres'], ['Twice as tall as the tallest building on Earth'], 'Mind your head. Those are clouds',
    [L('sand', 'Nassau County', 36, 1.2, .05), L('mud', 'St. Marys valley', 14, 2, .09), L('clay', 'Timber country', -6, 3.6, .15), L('mud', 'Okefenokee peat', -26, 6.2, .25), L('stone', 'Limestone', -99, 9.5, .4)],
    [[.12, 'Florida feels a wobble', 'Blames Ohio'], [.3, 'You are on the weather map', '60% chance of you'], [.5, 'Insurance no longer covers Florida', 'It did not before either'], [.7, 'Theme parks deny drifting', 'The mouse has no comment'], [.9, 'Cuba asks how big it is', 'And when it arrives']]),
  S('Geography', 5700, ['6 miles', '10 kilometres'], ['As high as airliners fly'], 'Everything to your left is Florida. For now',
    [L('sand', 'Atlantic coast', 36, 1.2, .05), L('mud', 'Okefenokee', 20, 2, .09), L('clay', 'Red hills', -8, 3.8, .15), L('stone', 'Chattahoochee limestone', -34, 7, .25), L('shell', 'Gulf coast', -99, 10.5, .4)],
    [[.14, 'Tallahassee can feel you breathe', 'Please use mints'], [.3, 'Half of Florida now packing', 'The other half did not notice'], [.5, 'Hanging on by the panhandle', 'Alabama offers to hold it'], [.68, 'Florida starts to creak', 'Everyone hears it'], [.84, 'Georgia clears its throat', 'It has beachfront now'], [.95, 'Stand on the Georgia side', 'Trust me']]),
];
STAGES.forEach((c, i) => { c.goal = i === STAGES.length - 1 ? BORDER_M : LENGTH * c.scale; c.from = i ? STAGES[i - 1].goal / c.goal : 0; c.hard = 21 ** i; c.worth = 42 ** i; for (const l of c.layers) { l.hard *= c.hard; l.worth *= c.worth; } });
export let LAYERS = STAGES[0].layers; export const chapter = n => { LAYERS = STAGES[n].layers; }, layerOf = x => LAYERS.findIndex(l => x > l.x);

// ---- Tools. Each chapter starts with bare hands again, because the old tools are now too small to see
// chip: breaks out whole pieces: 1 smooth, 2 crumbly, 3 split like rock. Then r is the size of a piece. Otherwise r is how round a bite is and dig how deep.
// rate: bites per second. power: against how hard the ground is. how: which movement the hands make
const T = (at, id, name, line, how, r, rate, dig, power, cost, reach = 2.9, chip = 0) => ({ at, id, name, line, how, r, rate, dig, power, cost, reach, chip });
export const TOOLS = [
  T(0, 'hands', 'Bare hands', 'Free. You were born with them', 'scoop', 0.16, 0.95, 0.1, 1, 0, 2.9, 2),
  T(0, 'spoon', 'Wooden spoon', 'Dishwasher safe', 'scoop', 0.2, 0.95, 0.13, 2, 14, 2.9, 1),
  T(0, 'mug', 'Office mug', 'World’s okayest digger', 'scoop', 0.22, 0.95, 0.145, 2.6, 28, 2.9, 1),
  T(0, 'bigspoon', 'Big spoon', 'The same spoon, but big', 'scoop', 0.24, 0.92, 0.16, 3.4, 55, 2.9, 1),
  T(0, 'pan', 'Gold pan', 'Found no gold. Found Florida', 'scoop', 0.265, 0.93, 0.175, 4.4, 95, 2.9, 1),
  T(0, 'trowel', 'Garden trowel', 'Finally, something made for this', 'stab', 0.29, 0.95, 0.19, 5.8, 160, 2.9, 2),
  T(0, 'hoe', 'Garden hoe', 'Weeds the lawn. Also the state', 'swing', 0.315, 0.88, 0.21, 7, 270, 2.9, 2),
  T(0, 'snow', 'Snow shovel', 'Never used. This is Florida', 'scoop', 0.34, 0.84, 0.235, 8.4, 420, 2.9, 1),
  T(0, 'shovel', 'Spade', 'Florida hates this one', 'scoop', 0.36, 0.8, 0.26, 10, 640, 2.9, 2),
  T(0, 'guitar', 'Guitar', 'Anyway, here is a hole', 'swing', 0.385, 0.84, 0.262, 12, 960, 2.9, 2),
  T(0, 'pickaxe', 'Pickaxe', 'For when the state says no', 'swing', 0.41, 0.85, 0.266, 14.5, 1400, 2.9, 3),
  T(0, 'anchor', 'Ship anchor', 'The ship is somebody else’s problem', 'swing', 0.43, 0.85, 0.27, 17.5, 2000, 2.9, 3),
  T(1, 'hands', 'Giant hands', 'The pickaxe is now a toothpick', 'scoop', 0.17, 0.85, 0.11, 1, 0, 2.9, 2),
  T(1, 'canoe', 'Canoe', 'Rented. You have until five', 'scoop', 0.2, 0.85, 0.13, 1.7, 30, 2.9, 1),
  T(1, 'toilet', 'Portable toilet', 'Occupied', 'stab', 0.225, 0.84, 0.15, 2.3, 75, 2.9, 2),
  T(1, 'truck', 'Pickup truck', 'Finally used for hauling something', 'scoop', 0.25, 0.82, 0.17, 3.1, 170, 2.9, 2),
  T(1, 'guard', 'Lifeguard tower', 'Nobody is watching the beach now', 'stab', 0.275, 0.8, 0.185, 4, 330, 2.9, 2),
  T(1, 'bus', 'School bus', 'School is out', 'swing', 0.3, 0.78, 0.2, 5.2, 600, 2.9, 3),
  T(1, 'excavator', 'Excavator', 'You hold it wrong. It works', 'scoop', 0.335, 0.73, 0.24, 6.8, 1100, 3.1, 2),
  T(1, 'hugespoon', 'Enormous spoon', 'Nobody asked for this. It works', 'scoop', 0.37, 0.68, 0.28, 9, 2000, 3.3, 1),
  T(1, 'loco', 'Steam locomotive', 'The next train is a hole', 'stab', 0.4, 0.68, 0.29, 11, 3300, 3.3, 3),
  T(1, 'dynamite', 'Fireworks', 'Two for one at the state line', 'throw', 0.7, 0.4, 1, 14, 5200, 9),
  T(2, 'hands', 'Landmark hands', 'You could high-five a hotel', 'scoop', 0.17, 0.8, 0.11, 1, 0, 2.9, 2),
  T(2, 'tower', 'Water tower', 'Still says welcome', 'swing', 0.2, 0.8, 0.13, 1.7, 45, 2.9, 3),
  T(2, 'light', 'Lighthouse', 'Ships will work it out', 'stab', 0.225, 0.79, 0.15, 2.3, 120, 2.9, 2),
  T(2, 'hotel', 'Beach hotel', 'Breakfast is included', 'stab', 0.25, 0.78, 0.17, 3.1, 260, 2.9, 2),
  T(2, 'jet', 'Airliner', 'Please return your seat upright', 'swing', 0.275, 0.75, 0.19, 4, 490, 3.1, 3),
  T(2, 'digger', 'Mine excavator', 'Germany wants it back', 'scoop', 0.3, 0.72, 0.21, 5.2, 900, 3.4, 2),
  T(2, 'galleon', 'Pirate ship', 'From a mini golf course', 'scoop', 0.335, 0.67, 0.245, 6.8, 1700, 3.4, 1),
  T(2, 'ship', 'Cruise ship', 'The buffet stays open', 'scoop', 0.37, 0.62, 0.28, 9, 3200, 3.6, 1),
  T(2, 'rocket', 'Space rocket', 'Borrowed from the Cape', 'throw', 0.72, 0.38, 1, 14, 8000, 9),
  T(3, 'hands', 'Weather hands', 'Please wash them. Clouds stain', 'scoop', 0.17, 0.75, 0.11, 1, 0, 2.9, 2),
  T(3, 'stadium', 'Football stadium', 'Seats 80,000. Scoops more', 'scoop', 0.2, 0.75, 0.13, 1.7, 60, 2.9, 1),
  T(3, 'castle', 'Theme park castle', 'Not that one. Our lawyers checked', 'stab', 0.225, 0.74, 0.15, 2.3, 170, 2.9, 2),
  T(3, 'bridge', 'Suspension bridge', 'Works better as a rake', 'swing', 0.25, 0.73, 0.17, 3.1, 380, 3.1, 3),
  T(3, 'moai', 'Stone head', 'It did not see this coming', 'swing', 0.275, 0.71, 0.19, 4, 740, 3.1, 3),
  T(3, 'skyline', 'Downtown', 'Rents went up with it', 'stab', 0.3, 0.68, 0.21, 5.2, 1400, 3.2, 2),
  T(3, 'skull', 'Giant fossil', 'Has been waiting to bite somebody', 'scoop', 0.335, 0.64, 0.245, 6.8, 2650, 3.3, 2),
  T(3, 'borer', 'Tunnel machine', 'Boring, but good at it', 'stab', 0.37, 0.6, 0.28, 9, 5000, 3.4, 2),
  T(3, 'hurricane', 'Jar of hurricane', 'Season starts in June. And now', 'throw', 0.74, 0.36, 1, 14, 13000, 9),
  T(4, 'hands', 'Geographic hands', 'One thumb covers a county', 'scoop', 0.18, 0.72, 0.12, 1, 0, 2.9, 2),
  T(4, 'ohio', 'Ohio', 'It was not using itself', 'scoop', 0.225, 0.72, 0.15, 1.8, 90, 3, 2),
  T(4, 'cheese', 'Wisconsin', 'We checked. It is all cheese', 'scoop', 0.25, 0.71, 0.17, 2.4, 240, 3, 2),
  T(4, 'pizza', 'New York', 'Fold it before you dig', 'scoop', 0.28, 0.7, 0.19, 3.1, 520, 3, 1),
  T(4, 'moon', 'The Moon', 'The tide is confused', 'swing', 0.31, 0.68, 0.21, 4, 1100, 3.1, 3),
  T(4, 'pop', 'Alaska', 'Melts if you take too long', 'stab', 0.35, 0.65, 0.24, 5.3, 2300, 3.2, 2),
  T(4, 'saturn', 'Saturn', 'It had rings. Now it has dirt', 'swing', 0.385, 0.63, 0.27, 7, 4600, 3.3, 3),
  T(4, 'blackhole', 'Black hole on a stick', 'Do not touch the middle', 'stab', 0.43, 0.61, 0.3, 9, 8500, 3.4, 1),
  T(4, 'finalspoon', 'The Spoon', 'It was always going to be a spoon', 'scoop', 0.52, 0.55, 0.42, 13, 15000, 3.8, 1),
];
TOOLS.forEach(t => { t.power *= 12 ** t.at; t.cost *= 66 ** t.at; }); export const firstTool = n => TOOLS.findIndex(t => t.at === n), lastTool = n => TOOLS.findLastIndex(t => t.at === n);
// They dig for themselves and leave the money at the stand. each: dollars per second. at: the chapter in which they can be hired
export const HELPERS = [
  ['dog', 'Dog', 'Digs up bones and brings them to you', 60, 0.3, 0], ['mole', 'Mole', 'Burrows for seashells. Used to live in Tampa', 380, 1, 0], ['bot', 'Dig robot', 'Carries dirt to the stand. Was told this is Ohio', 4000, 5, 1],
  ['man', 'Florida man', 'Brought his own shovel. And a chicken', 14000, 13, 1], ['crab', 'Crab union', 'Works sideways. Paid by the hour', 300000, 200, 2], ['dozer', 'Bulldozer', 'Pushes dirt about all day. Nobody is driving', 1.2e+06, 600, 2],
  ['frog', 'Swamp frog', 'Evicted from the Okefenokee', 1.7e+07, 8000, 3], ['mech', 'Army walker', 'Nobody asked where you got it', 7e+07, 26000, 3], ['gator', 'Alligator', 'Swims in your canal. Wants lanes', 9e+08, 330000, 4], ['ufo', 'Visitors', 'They have been waiting for this', 4e+09, 1.1e+06, 4],
].map(([id, name, line, cost, each, at]) => ({ id, name, line, cost, each, at }));
export const GEAR = [
  ['bag', 'Bigger bag', 'Holds 40% more dirt', 9, 2.6, 26, 0], ['arms', 'Stronger arms', 'Digs 12% harder', 15, 2.5, 40, 0], ['pace', 'Faster digging', '4% more digs per second', 25, 3.6, 14, 0], ['price', 'Sales talk', 'Everything sells for 12% more', 20, 2.5, 40, 0], ['boots', 'Flip-flops', 'Walk faster, jump higher', 30, 4, 7, 0],
  ['bite', 'Bigger bites', 'Every dig takes 3% more ground', 120, 6, 10, 0], ['luck', 'Soft spots', '2% more digs pay five times as much', 160, 6, 10, 0], ['magnet', 'Magnet', 'Pulls in finds from further away', 300, 9, 5, 1], ['drone', 'Delivery drone', 'Sells a full bag for you. Each level, more often', 5200, 30, 5, 1], ['boss', 'Foreman', 'Your crew earns 15% more', 3200, 6, 16, 1],
].map(([id, name, line, cost, grow, max, at]) => ({ id, name, line, cost, grow, max, at }));
// Small things in the ground, by chapter: [name, colour, worth in kilos of dirt]
export const ORES = [[['Seashell', '#f3d9c6'], ['Golf ball', '#fdfdf8'], ['Doubloon', '#ffc62e']], [['Beach chair', '#5cc3c9'], ['Jet ski', '#ff6a3c'], ['Lost pickup', '#ffc62e']], [['Mobile home', '#e8e2d2'], ['Yacht', '#9fd6f2'], ['Motel sign', '#ffc62e']], [['Golf course', '#7fc46a'], ['Shopping mall', '#d9cfe8'], ['Gold reserve', '#ffc62e']], [['Small airport', '#d5d8dd'], ['Orange grove', '#ff9a2e'], ['Theme park', '#ffc62e']]].map(c => c.map(([name, color], i) => ({ name, color, worth: [7, 16, 60][i], metal: 1 })));
// Finds: each new one makes everything sell for 4% more, for good. Six a chapter. [id, name, line, shape, colour]
export const FINDS = [
  ['duck', 'Pool duck', 'Escaped from a resort', 'duck', '#f5c92c'], ['gnome', 'Retired gnome', 'Moved here for the weather', 'gnome', '#b5483c'], ['key', 'Rental car key', 'They are still charging him', 'key', '#c9ccd1'], ['tooth', 'Gator tooth', 'The owner wants it back', 'cone', '#efe6cf'], ['cap', 'Bottle cap', 'Spring break, 1998', 'disc', '#c8372d'], ['spoon2', 'Somebody else’s spoon', 'You are not the first to try', 'spoon', '#d5d8dd'],
  ['remote', 'Hotel remote', 'Hotel included', 'box', '#26282c'], ['bone', 'Dinosaur bone', 'It retired here too', 'bone', '#e9dfc4'], ['coin', 'Theme park token', 'Worth one churro', 'disc', '#d9a441'], ['conch', 'Conch', 'You can hear Georgia in it', 'spiral', '#eebfa0'], ['pot', 'Flower pot', 'Somebody will miss that patio', 'pot', '#c0643c'], ['ball', 'Lost golf ball', 'There are a lot more', 'ball', '#f5f3ea'],
  ['anchor', 'Anchor', 'The ship is looking for it', 'key', '#8d949b'], ['wheel', 'Ferris wheel', 'Still turning. Somebody is still on it', 'disc', '#e46a8c'], ['cone2', 'Traffic cone', 'The roadworks were finished. In theory', 'cone', '#ff7a2e'], ['pearl', 'Big pearl', 'From a big oyster. Do not ask how big', 'ball', '#f1ecff'], ['sign', 'Billboard', 'A lawyer. His number is still up', 'box', '#f2c531'], ['rib', 'Whale rib', 'Wrong state, wrong century', 'bone', '#dfe5e2'],
  ['fountain', 'Fountain of youth', 'Needs a new pump', 'pot', '#7fb6c9'], ['dish', 'Radio dish', 'It only gets talk shows', 'disc', '#cfd4d9'], ['cape', 'Launch key', 'Please do not turn it', 'key', '#e0b53c'], ['storm', 'Small storm', 'Category one. It bites', 'spiral', '#b9cbd8'], ['mall', 'Food court', 'The pretzels are fresh', 'box', '#c98d5a'], ['orb', 'Golf ball the size of a town', 'Nobody found the club', 'ball', '#ffffff'],
  ['lake', 'Dry lake', 'You drank it. By accident', 'lump', '#58a0b8'], ['meteor', 'Meteor', 'Missed the dinosaurs. Hit a mall', 'lump', '#6a5a50'], ['crown', 'Lost county', 'Nobody reported it', 'gem', '#6fd08c'], ['gold', 'Spanish treasure fleet', 'It really did sink here, in 1715', 'disc', '#ffcf45'], ['spoon3', 'Ancient spoon', 'Older than Florida. Used', 'spoon', '#c9a24a'], ['receipt', 'Receipt for Florida', '1819. Five million dollars. No returns', 'box', '#efe6cf'],
].map(([id, name, line, shape, color], i) => ({ id, name, line, shape, color, at: Math.floor(i / 6) }));
// Jobs: small things to do for extra money. n: how much, for the chapter you are in
export const JOBS = [
  ['dig', 'Dig the canal {n} further', [.05, .09]], ['load', 'Fill {n} bags', [2, 4]], ['digs', 'Dig {n} times', [50, 120]], ['ore', 'Collect {n} things from the ground', [6, 14]], ['soft', 'Hit {n} soft spots', [3, 7]], ['sell', 'Sell dirt for {n}', [1, 1]],
].map(([id, text, range]) => ({ id, text, range }));
// Achievements: [id, name, what to do, is it done]
export const MEDALS = [
  ['first', 'Ground broken', 'Dig once', (g, s) => s.digs > 0], ['wet', 'Sea level', 'Let the ocean in', g => g.sea.got > 0], ['spoon', 'Cutlery', 'Buy the wooden spoon', (g, s) => s.stage > 0 || s.tool > 0], ['pick', 'Serious now', 'Buy the pickaxe', (g, s) => s.stage > 0 || s.tool >= 5], ['dog', 'Good dog', 'Hire the dog', (g, s) => s.help[0] > 0],
  ['grow1', 'Peach one', 'Become a giant', (g, s) => s.stage > 0], ['grow2', 'Peach two', 'Become a landmark', (g, s) => s.stage > 1], ['grow3', 'Peach three', 'Become weather', (g, s) => s.stage > 2], ['grow4', 'Peach four', 'Become geography', (g, s) => s.stage > 3], ['end', 'Florida deleted', 'Finish the job', (g, s) => s.done || s.trips > 0], ['twice', 'It came back', 'Delete Florida twice', (g, s) => s.trips > 1 || s.trips > 0 && s.done],
  ['k1', 'Calluses', 'Dig 1,000 times', (g, s) => s.digs >= 1000], ['k5', 'Hobby', 'Dig 5,000 times', (g, s) => s.digs >= 5000], ['k20', 'Problem', 'Dig 20,000 times', (g, s) => s.digs >= 20000], ['soft', 'Sweet spot', 'Hit 50 soft spots', (g, s) => s.soft >= 50], ['find1', 'Finders keepers', 'Find something lost', (g, s) => s.found.length > 0], ['find15', 'Lost and found', 'Find 15 things', (g, s) => s.found.length >= 15], ['find30', 'Everything they lost', 'Find all 30 things', (g, s) => s.found.length >= 30],
  ['crew5', 'Management', 'Have a crew of 5', (g, s) => s.help.reduce((a, b) => a + b, 0) >= 5], ['crew25', 'Department of Deletion', 'Have a crew of 25', (g, s) => s.help.reduce((a, b) => a + b, 0) >= 25], ['job10', 'Reliable', 'Finish 10 jobs', (g, s) => s.jobs >= 10], ['job50', 'Employee of the century', 'Finish 50 jobs', (g, s) => s.jobs >= 50], ['rich', 'Dirt rich', 'Hold a million dollars', (g, s) => s.cash >= 1e6], ['ohio', 'Sorry, Ohio', 'Dig with Ohio', (g, s) => TOOLS[s.use]?.id === 'ohio'], ['moon', 'One small step', 'Hit Florida with the Moon', (g, s) => TOOLS[s.use]?.id === 'moon'],
].map(([id, name, line, test]) => ({ id, name, line, test }));
// Real places on the border, by longitude. The game says their names as the canal passes them
export const PLACES = [[-81.55, 'St. Marys, Georgia', 'The ferry is on your left'], [-81.65, 'Interstate 95', 'Now with a gap'], [-82.0, 'Folkston, Georgia', 'Gateway to the Okefenokee. And now to the sea'], [-83.2, 'Interstate 75', 'Holiday traffic takes the ferry'], [-83.98, 'Thomasville road', 'Famous for roses. You stepped on two'], [-84.86, 'Lake Seminole', 'Georgia and Alabama say hello'], [-85.4, 'Highway 231', 'Beach traffic turns around'], [-86.4, 'Florala', 'Half Florida, half Alabama. Awkward'], [-87.3, 'Flomaton', 'Same idea, further west'], [-87.5, 'Perdido River', 'It means lost. It soon is']];
const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp'];
export const short = n => { if (n < 1000) return n < 10 && n % 1 ? n.toFixed(1) : String(Math.floor(n)); const e = Math.min(UNITS.length - 1, Math.floor(Math.log10(n) / 3)), v = n / 1000 ** e; return (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : v.toFixed(0)) + UNITS[e]; };
// A share of the whole border: as many digits as it takes to see it move
export const share = p => p >= 1 ? '100%' : p < 1e-6 ? '0%' : p >= .1 ? `${(Math.floor(p * 1000) / 10).toFixed(1)}%` : p >= .001 ? `${(Math.floor(p * 1e4) / 100).toFixed(2)}%` : `${(Math.floor(p * 1e6) / 1e4).toFixed(4)}%`;
// Real distance, in miles and feet or in metric
export const distance = (m, us = true) => us ? (m < 400 ? `${Math.floor(m * 3.28084).toLocaleString('en')} ft` : m < 16093 ? `${(Math.floor(m / 160.934) / 10).toFixed(1)} miles` : `${Math.floor(m / 1609.34)} miles`) : m < 1000 ? `${Math.floor(m)} m` : m < 1e4 ? `${(Math.floor(m / 100) / 10).toFixed(1)} km` : `${Math.floor(m / 1000)} km`;
// Real weight of kg of dirt as you hold it in a chapter: size goes up with the scale, weight with its cube
export const weight = (kg, n) => { const t = kg * STAGES[n].scale ** 3 / 1000; return n ? `${short(t)} tons` : `${Math.floor(kg)} kg`; };
export const span = s => { const y = s / 31557600; return y >= 1e4 ? `${short(y)} years` : y >= 2 ? `${Math.round(y).toLocaleString('en')} years` : s > 172800 ? `${Math.round(s / 86400)} days` : s > 7200 ? `${Math.round(s / 3600)} hours` : `${Math.max(1, Math.round(s / 60))} minutes`; };
