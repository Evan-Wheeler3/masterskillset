// The creatures as fighters: element, home, numbers and moves. No graphics here.
export const ELEMENTS = ['Tide', 'Shade', 'Flame', 'Frost', 'Bloom', 'Storm'];   // each is strong against the next two, and weak to the two before
export const COLOR = { Tide: '#3fb6e8', Shade: '#b45ae0', Flame: '#ff7a33', Frost: '#7fdcff', Bloom: '#6fc95a', Storm: '#8f97ff', Star: '#ffd76a' };
export function edge(a, d) { // how well element a does against d
  const i = ELEMENTS.indexOf(a), j = ELEMENTS.indexOf(d); if (i < 0 || j < 0) return 1; const k = (j - i + 6) % 6; return k === 1 || k === 2 ? 1.6 : k === 4 || k === 5 ? .62 : 1;
}
export const TRICKS = { heal: 'Heals a third of its health', guard: 'Halves the next two hits', rally: 'Hits harder for three turns', weaken: 'The foe hits softer for three turns', leech: 'Drains health from the foe' };
const m = (name, elem, home, hp, atk, def, spd, strike, blast, trick, kind, last, about) => ({ name, elem, home, hp, atk, def, spd, moves: [{ name: strike, kind: 'strike', pow: 40 }, { name: blast, kind: 'blast', pow: 62, elem }, { name: trick, kind: 'trick', fx: kind, pow: kind === 'leech' ? 38 : 0, elem }, { name: last, kind: 'last', pow: 128, elem }], about });
// home: which world. The fourth of each home is its guardian.
export const ROSTER = {
  kindlefox: m('Kindlefox', 'Flame', 0, 92, 108, 88, 116, 'Quick Snap', 'Brush Fire', 'Stoke', 'rally', 'Five-Tail Blaze', 'Runs on warm air. Each tail is lit from a different sunset.'),
  cindermoth: m('Cindermoth', 'Flame', 0, 88, 112, 80, 110, 'Wing Slap', 'Ember Dust', 'Smoke Veil', 'weaken', 'Moonburn', 'Drawn to anything brighter than itself, which is not much.'),
  cragclaw: m('Cragclaw', 'Flame', 0, 112, 100, 122, 62, 'Pinch', 'Lava Spit', 'Hunker', 'guard', 'Eruption', 'Its shell is a working volcano. Do not tap on it.'),
  solgrath: m('Solgrath', 'Flame', 0, 118, 122, 104, 94, 'Rend', 'Sunfire', 'Bask', 'heal', 'Second Sun', 'Guardian of the Amber Strait. The sun sets when it lies down.'),
  zephyrowl: m('Zephyrowl', 'Storm', 1, 98, 100, 94, 108, 'Talon', 'Static Hoot', 'Tailwind', 'rally', 'Eye of the Storm', 'Hears lightning a full second before it strikes.'),
  arcfly: m('Arcfly', 'Storm', 1, 78, 114, 76, 134, 'Dart', 'Live Wire', 'Flicker', 'weaken', 'Chain Arc', 'Too fast to photograph. Every picture of it is a streak.'),
  galehorn: m('Galehorn', 'Storm', 1, 104, 104, 100, 102, 'Gore', 'Antler Spark', 'Cloud Coat', 'guard', 'Thunderhead', 'Its antlers grow a new branch each time they are struck.'),
  tempestrix: m('Tempestrix', 'Storm', 1, 116, 124, 98, 112, 'Coil Lash', 'Forked Breath', 'Eat Lightning', 'heal', 'Sky Splitter', 'Guardian of the Squall. The rain follows it, not the other way round.'),
  narwhisk: m('Narwhisk', 'Frost', 2, 106, 104, 100, 90, 'Lance', 'Sleet', 'Blubber Up', 'guard', 'Glass Tide', 'Carves its name in icebergs, badly.'),
  shardling: m('Shardling', 'Frost', 2, 100, 106, 124, 58, 'Fist', 'Shard Volley', 'Cold Stare', 'weaken', 'Avalanche', 'A glacier that got up one morning and left.'),
  mammoroth: m('Mammoroth', 'Frost', 2, 130, 98, 108, 64, 'Tusk', 'Snow Trumpet', 'Second Coat', 'heal', 'Long Winter', 'Nobody told it that ears are not wings.'),
  cryovane: m('Cryovane', 'Frost', 2, 112, 126, 102, 104, 'Ice Fang', 'Hoarbreath', 'Keen Edge', 'rally', 'Absolute Zero', 'Guardian of the Aurora Shelf. The lights in the sky are its breath.'),
  fernsteed: m('Fernsteed', 'Bloom', 3, 100, 98, 102, 96, 'Headbutt', 'Leaf Gale', 'Root Sip', 'leech', 'Greenwave', 'Holds on to seaweed when it sleeps, and sometimes to boats.'),
  petalwing: m('Petalwing', 'Bloom', 3, 84, 108, 80, 128, 'Beak Jab', 'Petal Burst', 'Nectar', 'heal', 'Full Bloom', 'Its heart beats so fast that it hums a note. The note is F.'),
  mossmother: m('Mossmother', 'Bloom', 3, 128, 92, 124, 52, 'Slow Bump', 'Seed Storm', 'Shell In', 'guard', 'Old Growth', 'The tree on its back is older than it is.'),
  quetzara: m('Quetzara', 'Bloom', 3, 114, 118, 100, 116, 'Fang', 'Feather Rain', 'Sweet Pollen', 'leech', 'Springtide', 'Guardian of Blossom Reef. Flowers open when it passes overhead.'),
  lumaray: m('Lumaray', 'Tide', 4, 100, 102, 96, 106, 'Wing Cut', 'Light Surge', 'Glide', 'heal', 'Deep Glow', 'The first friend most flyers make. Glows when it is pleased.'),
  medusine: m('Medusine', 'Tide', 4, 96, 104, 92, 84, 'Sting', 'Bell Pulse', 'Drift Off', 'leech', 'Thousand Threads', 'Thinks with its whole body. Mostly about lunch.'),
  octavine: m('Octavine', 'Tide', 4, 106, 100, 98, 92, 'Slap', 'Whirlpool', 'Ink Cloud', 'weaken', 'Eight Fists', 'Every arm has an opinion. They vote.'),
  levianor: m('Levianor', 'Tide', 4, 126, 116, 110, 82, 'Crush', 'Riptide', 'Salt Armour', 'guard', 'Flood', 'Guardian of the Glass Sea. It has been mistaken for an island twice.'),
  vesperix: m('Vesperix', 'Shade', 5, 90, 110, 82, 124, 'Nip', 'Dark Echo', 'Night Sip', 'leech', 'Lights Out', 'Sleeps upside down on nothing at all.'),
  lanternmaw: m('Lanternmaw', 'Shade', 5, 112, 114, 96, 66, 'Chomp', 'False Light', 'Lure', 'weaken', 'Swallow', 'The light is friendly. The rest of it is still learning.'),
  voidscarab: m('Voidscarab', 'Shade', 5, 98, 104, 120, 80, 'Horn Toss', 'Umbra Beam', 'Case Shut', 'guard', 'Roll the Moon', 'Pushes small moons about for reasons of its own.'),
  trinox: m('Trinox', 'Shade', 5, 122, 122, 104, 90, 'Triple Bite', 'Three Curses', 'Argue', 'rally', 'Eclipse', 'Guardian of the Hollow Dark. The left head is the nice one.'),
  astrael: m('Astrael', 'Star', 6, 132, 128, 112, 120, 'Star Rake', 'Dawnlight', 'Rekindle', 'heal', 'First Morning', 'It has been watching you since your first flight.'),
};
export const IDS = Object.keys(ROSTER), STARTERS = ['lumaray', 'kindlefox', 'petalwing'];
export const homeOf = w => IDS.filter(i => ROSTER[i].home === w), guardian = w => w === 6 ? 'astrael' : homeOf(w)[3];
