// What a label can mean. One line per model: id | names, the first is shown | real height in metres | kind
// kinds: c person, a animal, v vehicle, b building, n nature, p prop, s furniture you can put things on, k creature
// Ids starting with "x_" are built in code (models.js). The rest are files in build/models.
const LINES = `
x_person|person,man,woman,guy,girl,boy,lady,kid,child,character,figure,people,somebody,someone,stranger,hero,villain,friend,mother,father,mom,dad,brother,sister,detective,cop,policeman,policewoman,officer,sheriff,cowboy,driver,waitress,waiter,bartender,doctor,nurse,teacher,thief,robber,killer,suspect,victim,bride,groom,businessman,boss,agent,student,chef,priest,runner,dancer,singer,crowd,guard,gangster,hitchhiker,old man,old woman,baby,actor|1.75|c
adventurer|adventurer,explorer,survivor|1.8|c
worker|worker,civilian|1.8|c
hooded_adventurer|hooded figure,assassin,ranger|1.75|c
monarch|king,queen,knight,monarch,prince|1.9|c
soldier|soldier,marine,army man|1.8|c
astronaut|frog astronaut|1.5|c
pirate|pirate,captain|1.7|c
rogue|elf,archer|1.6|c
blocky_j|toy cop,toy police|1.7|c
blocky_q|toy businessman|1.7|c
blocky_i|toy scientist,toy doctor|1.7|c
blocky_g|robot man,cyborg|1.8|c
mini_male_c|mini cop|1.4|c
mini_female_a|mini girl|1.4|c
mini_male_d|mini businessman|1.4|c
zombie|zombie,undead|1.7|k
zombie_grunt|big zombie|2|k
skeleton|skeleton|1.75|k
skeleton_crew|skeleton warrior|1.8|k
ghost|ghost,spirit|1.8|k
demon|demon,devil|2|k
demon_blue|blue demon,monster,creature,beast|2.2|k
goblin|goblin,troll|1.2|k
orc_brute|orc,ogre|2.2|k
ninja_brute|ninja|1.7|k
yeti|yeti,bigfoot,sasquatch|2.5|k
alien_big|alien,extraterrestrial|2|k
dragon|dragon|4|k
wyvern|wyvern|3|k
trex|t rex,tyrannosaurus,dinosaur|4.5|k
raptor|raptor,velociraptor|1.7|k
triceratops|triceratops|3|k
robot_walker|robot,droid|1.6|k
robot_large|big robot|2.5|k
robot_flyer|drone,flying robot|.7|k
mech|mech|4|k
slime_green|slime,blob|1|k
shiba|dog,puppy,hound|.6|a
husky|husky|.65|a
pug|pug|.4|a
wolf|wolf,coyote|.85|a
cat|cat,kitten|.35|a
fox|fox|.5|a
deer|deer,doe,fawn|1.2|a
stag|stag,buck,elk,moose|1.7|a
frog|frog,toad|.2|a
fish|fish,shark|.4|a
crab|crab|.3|a
bat|bat|.4|a
bee|bee,wasp|.2|a
x_horse|horse,pony,donkey,cow|1.9|a
x_bird|bird,crow,seagull,eagle,raven,pigeon,birds|.35|a
sedan|car,sedan,automobile,vehicle|1.45|v
sedan_sports|sports car,mustang,muscle car,getaway car|1.3|v
hatchback_sports|hatchback|1.45|v
suv|suv,jeep|1.75|v
suv_luxury|luxury suv,limo,limousine|1.75|v
taxi|taxi,cab|1.55|v
police_car|police car,cop car,squad car,cruiser,patrol car|1.55|v
van|van,minivan|1.95|v
truck|pickup,pickup truck,truck|1.8|v
delivery_van|delivery truck,box truck,moving truck,semi,lorry|2.8|v
delivery_flat|flatbed,tow truck|2.1|v
ambulance|ambulance|2.4|v
firetruck|fire truck,fire engine,firetruck|2.8|v
garbage_truck|garbage truck|2.8|v
race_car|race car,formula one|1|v
tractor|tractor|2.6|v
digger|bulldozer,digger,excavator|2.8|v
tank|tank|2.4|v
kart_a|go kart,kart|1.2|v
rocket|rocket,rocket ship|12|v
speeder_a|spaceship,spacecraft,ufo|2.5|v
cargo_ship|cargo spaceship|4|v
rover|rover|1.5|v
x_plane|plane,airplane,aeroplane,jet,aircraft|5|v
x_helicopter|helicopter,chopper|3|v
x_boat|boat,rowboat,sailboat,canoe,ship,yacht|4|v
x_train|train,subway,tram,locomotive|3.6|v
x_bus|bus,school bus,coach|3.1|v
x_bike|bicycle,bike,motorcycle,motorbike|1.1|v
building_a|building,apartment,apartments,office,offices,hotel,motel,hospital,bank,police station,school|10|b
building_b|apartment block|10|b
building_d|town house|9|b
building_e|office building,station,warehouse,factory|7|b
building_f|tall building,apartment building|14|b
building_h|dark building|10|b
skyscraper_a|skyscraper,tower block,city,skyline|45|b
skyscraper_b|glass tower|50|b
skyscraper_c|office tower|48|b
hangar|hangar,bunker|5|b
tent|tent,camp|2|b
x_house|house,home,cabin,cottage,shack,farmhouse,mansion,hut|6|b
x_barn|barn,stable|8|b
x_shop|diner,shop,store,restaurant,cafe,bar,saloon,gas station,bakery,market,pub,storefront|4.5|b
x_church|church,chapel,temple|14|b
x_castle|castle,fortress,palace|18|b
x_tower|tower,lighthouse,silo,water tower|16|b
x_bridge|bridge,overpass|6|b
x_wall|wall,fence wall,brick wall|3|b
x_door|door,doorway,gate,entrance,elevator|2.1|b
x_window|window|1.4|b
x_stairs|stairs,staircase,steps|2.6|b
tree_oak|tree,oak,trees|6|n
tree_autumn|autumn tree,fall tree|6|n
tree_fat|round tree|5|n
tree_pine|pine,pine tree,fir,christmas tree,forest,woods|8|n
tree_pine_tall|tall pine|11|n
tree_palm|palm,palm tree|7|n
cactus|cactus,cacti|2|n
bush_large|bush,shrub,hedge|1|n
flower_red|flower,rose,tulip,flowers|.5|n
mushroom_red|mushroom|.3|n
rock_large|rock,boulder,stone,rocks|1.2|n
rock_tall|cliff,rock formation|6|n
rock_small|small rock|.5|n
stump|stump,tree stump|.5|n
log|log|.5|n
x_mountain|mountain,mountains,hill,hills,volcano,butte,mesa|90|n
x_fire|fire,flames,explosion|1.2|n
campfire|campfire ring|.3|n
f_sofa_three_seat|sofa,couch|.85|s
f_sofa_two_seat|loveseat|.75|s
f_chair_dining|chair,seat|1|s
f_chair_arm_modern|armchair,easy chair|.85|s
f_chair_arm_classic|classic armchair,throne|1|s
f_chair_lounge_midcentury|lounge chair,office chair|.85|s
f_chair_shell_stacking|school chair|.8|s
f_stool_bar_metal|stool,bar stool|1|s
f_bench_painted|bench,park bench|.85|s
f_table_coffee_industrial|table,dining table|.75|s
f_table_cafe_round|round table,cafe table|.75|s
f_table_coffee_rect|coffee table|.45|s
f_table_side_low|side table,nightstand|.55|s
f_outdoor_table_set|patio set,table and chairs|.9|s
f_cabinet_wood_modern|cabinet,dresser,sideboard,tv stand|.6|s
f_shelf_display_oak|bookshelf,bookcase,shelf,shelves|1.9|s
f_shelf_steel_modern|metal shelf|1.8|s
x_desk|desk,workbench|.76|s
x_counter|counter,bar counter,kitchen counter,reception|1.05|s
x_bed|bed,mattress|1|s
f_plant_floor_tall|potted plant,plant,houseplant|1.2|p
f_plant_table|small plant|.35|p
f_decor_vase_ceramic|vase|.35|p
f_decor_books|books,book|.25|p
f_decor_pillows|pillow,cushion,pillows|.4|p
f_art_frame_landscape|painting,picture,picture frame|.6|p
f_light_pendant_modern|ceiling lamp,hanging lamp,pendant light|.9|p
x_lamp|lamp,floor lamp|1.6|p
x_streetlamp|street lamp,streetlight,street light,lamppost,lamp post|5|p
x_trafficlight|traffic light,stoplight|4.2|p
x_sign|sign,billboard,stop sign,road sign,signpost|2.6|p
x_pole|telephone pole,power line,flagpole,pole|8|p
x_tv|tv,television,monitor,screen|.8|p
x_computer|computer,laptop|.35|p
x_phone|phone,cell phone,telephone|.16|p
x_phonebooth|phone booth,telephone booth|2.3|p
x_pistol|gun,pistol,revolver,handgun|.16|p
x_bottle|bottle,beer,wine|.28|p
x_cup|cup,mug,coffee,glass,drink|.12|p
x_briefcase|briefcase,suitcase,bag,luggage,case|.45|p
x_umbrella|umbrella,parasol|2.1|p
x_gravestone|gravestone,tombstone,grave,headstone|1|p
x_box|box,package,parcel,cube|.6|p
x_balloon|balloon,balloons|1.6|p
x_ball|ball,football,basketball|.3|p
x_barrier|barrier,roadblock,barricade|1|p
barrel|barrel,drum|.95|p
barrels|barrels|1.1|p
crate|crate|.6|p
chest|chest,treasure chest,treasure|.7|p
column|column,pillar|4|p
column_broken|ruins,broken column|3|p
obelisk|obelisk,monument,statue|7|p
fence|fence,railing|1.1|p
satellite_dish|satellite dish,antenna|4|p
generator|generator,machine|1.5|p
turret|turret,cannon|1.4|p
target|target|1|p
sword|sword,blade,knife|1|p
greatsword|greatsword|1.5|p
axe|axe,hatchet|.8|p
grenade|grenade,bomb|.2|p
blaster_e|rifle,shotgun,machine gun|.35|p
blaster_a|blaster,laser gun|.3|p
coin|coin,money,gold|.3|p
crystal|crystal,gem|1.2|p
meteor|meteor,asteroid|3|p
burger|burger,hamburger|.12|p
pizza|pizza|.06|p
hot_dog|hot dog|.1|p
fries|fries|.18|p
donut|donut,doughnut|.08|p
cake|cake,birthday cake|.2|p
cupcake|cupcake|.12|p
ice_cream|ice cream|.2|p
taco|taco|.1|p
sushi|sushi|.05|p
cheese|cheese|.1|p
apple|apple|.09|p
banana|banana|.1|p
watermelon|watermelon|.3|p
carrot|carrot|.2|p
pumpkin|pumpkin,jack o lantern|.35|p`;

export const CATALOG = LINES.trim().split('\n').map(l => {
  const [id, names, h, kind] = l.split('|');
  return { id, names: names.split(','), name: names.split(',')[0], h: +h, kind };
});
export const byId = Object.fromEntries(CATALOG.map(c => [c.id, c]));
const nice = s => s[0].toUpperCase() + s.slice(1);
export const niceName = id => nice(byId[id]?.name || id);

// Labels that change the whole shot instead of adding a model
const SPECIAL = {
  horizon: 'horizon,horizon line,skyline line,eye line',
  sun: 'sun,sunlight', sunset: 'sunset,sunrise,dusk,dawn,golden hour', moon: 'moon,full moon', night: 'night,night sky,stars,star,dark sky',
  cloud: 'cloud,clouds,smoke,fog bank', rain: 'rain,storm,raining', sky: 'sky,blue sky',
  road: 'road,street,highway,path,track,sidewalk,alley,driveway,rail,railroad', river: 'river,stream,creek,canal',
  grass: 'grass,field,lawn,meadow,park,ground', desert: 'desert,sand,beach,dirt,dunes', snow: 'snow,ice', water: 'water,sea,ocean,lake,waves,pool',
  floor: 'floor,room,indoors,interior,carpet',
};
const DICT = {};
for (const c of CATALOG) for (const n of c.names) DICT[n] ??= { id: c.id };
for (const [k, v] of Object.entries(SPECIAL)) for (const n of v.split(',')) DICT[n] = { special: k };

export const POSES = {
  stand: 'stand,standing,waiting', walk: 'walk,walking,walks,strolling,entering,leaving', run: 'run,running,runs,chasing,fleeing,sprinting,escaping',
  sit: 'sit,sitting,sits,seated,driving', kneel: 'kneel,kneeling,proposing', crouch: 'crouch,crouching,hiding,sneaking,ducking', point: 'point,pointing',
  wave: 'wave,waving', handsup: 'hands up,surrender,surrendering,cheering,celebrating,arms up', aim: 'aim,aiming,shooting', phone: 'on the phone,on phone,calling,phoning',
  crossed: 'arms crossed,crossed arms,angry', fight: 'fight,fighting,punching,boxing', lie: 'lying,lying down,dead,sleeping,asleep,body,unconscious,laying',
  jump: 'jump,jumping,leaping', fall: 'fall,falling', dance: 'dance,dancing',
};
export const POSE_NAMES = { stand: 'Standing', walk: 'Walking', run: 'Running', sit: 'Sitting', kneel: 'Kneeling', crouch: 'Crouching', point: 'Pointing', wave: 'Waving', handsup: 'Hands up', aim: 'Aiming', phone: 'On the phone', crossed: 'Arms crossed', fight: 'Fighting', lie: 'Lying down', jump: 'Jumping', fall: 'Falling', dance: 'Dancing' };
const FACE = { left: 'left,facing left', right: 'right,facing right', back: 'away,facing away,from behind,back turned,back', front: 'facing camera,toward camera,towards us,front' };
const has = (t, list) => list.split(',').find(w => (' ' + t + ' ').includes(' ' + w + ' '));

// "tired cop running left" -> { id:'x_person', pose:'run', face:'left', words:'tired cop running left' }
export function readLabel(label, cast = []) {
  const t = (label || '').toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  const out = { text: label.trim(), words: t };
  for (const [k, v] of Object.entries(POSES)) if (has(t, v)) out.pose = k;
  for (const [k, v] of Object.entries(FACE)) if (has(t, v)) out.face = k;
  if (/\b(with|holding|has) (a |an |the |his |her )?(gun|pistol|revolver|rifle)\b/.test(t)) { out.pose ??= 'aim'; out.hold = 'gun'; }
  if (out.pose === 'aim') out.hold = 'gun';
  if (/\b(close ?up|closeup)\b/.test(t)) out.close = true;
  const head = t.split(/ (?:with|in|on|by|near|holding|at|next|behind|from|and|under|of|who|has) /)[0];
  const find = s => {
    const w = s.split(' ');
    for (let n = Math.min(4, w.length); n; n--) for (let i = w.length - n; i >= 0; i--) {
      const p = w.slice(i, i + n).join(' ');
      for (const q of [p, p.replace(/ies$/, 'y'), p.replace(/es$/, ''), p.replace(/s$/, '')]) if (Object.hasOwn(DICT, q)) return DICT[q];
    }
  };
  // Script names win over loose words: "Rose" is a person when the script has a ROSE
  if (cast.some(c => (' ' + head + ' ').includes(' ' + c.toLowerCase() + ' '))) return { ...out, id: 'x_person' };
  const hit = find(head) || find(t);
  if (hit) return { ...out, ...hit };
  if (out.pose) return { ...out, id: 'x_person' };
  return { ...out, id: null };
}

export function search(q, n = 40) {
  q = q.toLowerCase().trim();
  if (!q) return CATALOG.slice(0, n);
  const s = c => Math.min(...c.names.map(x => x === q ? 0 : x.startsWith(q) ? 1 : x.includes(q) ? 2 : 9));
  return CATALOG.map(c => [s(c), c]).filter(a => a[0] < 9).sort((a, b) => a[0] - b[0]).slice(0, n).map(a => a[1]);
}
