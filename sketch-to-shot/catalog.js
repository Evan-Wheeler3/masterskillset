// What a label can mean. The library (build/lib.json) has about 2,600 models; WORDS says which of them everyday words stand for.
// Words that are not here are looked up in the library's own names.
export let CATALOG = []; export let byId = {};

// words | models to choose from (people get one each, so two men in a shot differ)
const WORDS = `
vital signs monitor,heartbeat monitor,heart monitor,heart rate monitor,ekg,ecg,ekg monitor,ecg monitor,ekg machine,hospital monitor,medical monitor,patient monitor,life support,heart machine|vital-signs-monitor
iv,iv stand,iv drip,iv bag,iv pole,drip,drip stand|iv-drip-stand
ventilator,anesthesia machine,breathing machine|anaesthesia-machine
oxygen tank,gas cylinder,oxygen|medical-gas-cylinder
operating table,surgery table,exam table,examination table,examination bed|examination-couch
surgical light,operating light|surgical-light
stretcher,gurney,trolley|patient-trolley
x ray machine,mri,mri machine,ct scanner,scanner|ct-scanner-gantry
crash cart,medical cart|crash-cart
medicine cabinet|medicine-cabinet
incubator|neonatal-incubator
hospital curtain,privacy curtain|privacy-curtain-panel
clipboard,chart,medical chart|patient-chart-tablet
ceiling light,pendant light,hanging lamp,light bulb,lightbulb|ceiling-pendant
bunk bed,cot,mattress|bed
king bed,double bed,hotel bed|hotel-king-bed
pillow,cushion|cushion
body,dead body,corpse,victim,hostage|suburban-resident,player-in-a-cardigan,poker-pro
actor,partner,neighbor,neighbour,coworker,colleague,roommate,customer,tourist guy,guest,passenger|cafe-customer,poker-pro,visitor-with-badge
prisoner,inmate,convict|poker-pro,player-in-flannel
taxi,cab,taxi cab,yellow cab|yellow-cab
director,film crew,cameraman,crew,photographer,reporter,journalist|visitor-with-badge,graduate-student
bouncer|uniformed-floor-guard
hitman,sniper|salaryman-commuter,outlaw
hitchhiker|backpacker
trucker,biker|player-in-flannel,tradesman
masked man,man in mask|hooded-cultist
boxer,fighter|teen-player
couple|suburban-resident,player-in-a-cardigan
family|parent-chaperone,player-in-a-cardigan,schoolkid
twins|kid-with-a-flashlight
army,troops|spear-soldier,ashigaru-foot-soldier
mummy,ghoul|shambling-ghoul
widow|mourning-widow
angel|cathedral-angel
monitor,computer monitor,computer screen,screen,desktop,desktop computer,pc|desk-monitor
keyboard|desk-keyboard
projector screen,whiteboard|whiteboard
blackboard,chalkboard|chalkboard-menu-board
flipchart,easel|flipchart-easel
radio,boombox,speaker,stereo|boombox
record player,turntable|turntable
hourglass|an-hourglass-with-sand
rope|rope-coil
handcuffs,manacles,shackles|wall-manacle-fitting
prison bars,jail bars,bars,cell,jail cell,prison cell,cell door,jail door,prison door|barred-cell-door
cage|barred-portcullis
police tape,crime scene tape,caution tape,rope barrier,velvet rope|velvet-rope-stanchion
flashlight|miner-lantern
road barrier,crash barrier,guard rail|crash-barrier-run
control tower|control-tower
train platform,platform,station platform|platform-run
subway train,subway car|railbus
airport,terminal|transit-station-module
metal detector|walk-through-security-arch
x ray scanner,baggage scanner,conveyor belt,conveyor|x-ray-baggage-conveyor
shopping cart,luggage cart|brass-luggage-cart
cash register,register,till|pos-terminal
checkout,checkout counter|service-counter-module
shelves of food,grocery shelf,grocery aisle,aisle,supermarket shelf|supply-shelving-rack
frying pan,pan|cazuela-pot
pot,cooking pot|cazuela-pot
altar|stone-altar
church bench,pew,pews,church pew|wooden-bench
cross,crucifix|grave-cross
cemetery,graveyard|carved-headstone
open grave|grave-plot
control panel,cockpit,console,dashboard|arcade-console
toll booth,booth|passport-control-booth
tunnel|tunnel-portal
overpass|road-overbridge
fire escape|fire-escape-section
storefront,shop front|one-storey-shop-row
market,market stall|market-stall
protest sign|yard-sign
podium,lectern|pit-podium
stage lights,stage light|follow-spot
drum kit,drums|war-drum-on-stand
dance floor|showroom-stage-deck
slot machine|video-slot-machine
pile of money,money pile,stacks of money|banded-cash-bundle
gold bars,gold bar|ingot-stack
gold pile|gold-hoard-mound
safe door,vault door|vault-strongroom
spiral staircase|spiral-stair-shaft
porch swing|backyard-swing-set
treehouse|lookout-watchtower
lockers,locker|locker-bank
stadium,bleachers|amphitheatre-bench-row
diving board|pier-access-stair
beach chair,lounge chair,deck chair,pool chair|striped-deck-chair
sun lounger|sun-lounger
shipwreck,wreck|wooden-wreck-stern-section
fishing net|net-pile
torch on wall,wall torch|wall-torch-bracket
dungeon|dungeon-wall-module
drawbridge|castle-gatehouse
fridge full of beer,drinks fridge|glass-door-drinks-fridge
smokestack,chimney|chimney-roof-passage
pallet|material-pallet
garbage bags,garbage bag,trash bag,trash bags|cargo-sack
trash,garbage|metal-trash-can
stroller,baby carriage,pram|wooden-hand-cart
mine shaft|mine-headframe
missile,torpedo|toy-rocket
mast|tower-crane-mast
pirate flag|jolly-roger-pole
coral,reef|coral-bommie
seaweed,kelp|seagrass-tuft
spider web,cobweb,web|cobweb-drape
bird in sky|herring-gull
vulture,falcon|crow
sled,sleigh,toboggan|wooden-toboggan
christmas tree|cut-fir-in-a
photo,photo frame,photograph|framed-wall-art
vase,urn|funerary-urn
key,keys|chest-key
cubicle|demountable-partition-run
water cooler|water-carafe
printer,copy machine,copier,photocopier|multifunction-printer
elevator doors,elevator door|lift-landing-door
sewer,manhole|manhole-cover
robot arm|liquid-handling-robot
time machine,machine,generator|portal-generator
portal|portal
crystal ball|divination-orb
cauldron|bubbling-tripod-cauldron
potion|potion-bottle
nest|brood-nest
lava|lava-rock-pile
vines,vine|hanging-vine-run
bones,bone|bone-scatter
gravestone angel,angel statue|stone-grave-angel
column,pillar,pillars,columns|structural-column-casing
arch,archway|arched-passage
fire extinguisher|fire-extinguisher
hat,wizard hat|wizard-hat
crown|crown
backpack,duffel bag,handbag,purse,shopping bag,bags|cargo-sack
steering wheel|ship-s-wheel
lawn mower,mower|push-lawn-mower
punching bag|cargo-sack
security camera,cctv|eye-in-the-sky
beer|bottle
whiskey|whiskey-bottle-and-glass
candles|candle-spike-cluster
sushi,food,meal,dinner|serving-tray
satellite,drone|service-drone-bot
smoke machine|yard-fog-machine
fishbowl,aquarium,fish tank|rimless-display-tank
swing|backyard-swing-set
wheel|tire
tire,tyre|tire
tree swing|lakeside-swing-tree
wheelbarrow|wheelbarrow
harp|gilded-harp
microwave|microwave-oven
horse and carriage,carriage|stagecoach
bed frame|bed
back seat,driver seat,car seat,love seat,loveseat|sofa
tv stand,television stand|low-media-unit
boxing ring|raised-pit-platform
truck stop,rest stop|convenience-store
playground|playground-slide
hammock|hammock-on-posts
marshmallow|marshmallow-stick
rooftop,roof|gable-roof-section
porch|front-porch-bay-module
rv,motorhome,motor home|camper-van
band|street-vendor
poker chips,chips|casino-chip
evidence marker|sandwich-board-sign
forklift|telehandler
shelf,shelves,shelving|supply-shelving-rack
lamp post,streetlamp|street-lamp
nurse|ward-nurse,hospital-nurse
trampoline|backyard-trampoline
seesaw|teeter-totter
bbq,barbecue,grill|backyard-barbecue-grill
ship deck|dock-platform-section
hospital building|multi-storey-ward-block
man,guy,person,character,figure,somebody,someone,stranger,hero,husband,friend,brother,dude,male,boyfriend,father,dad,uncle|suburban-resident,player-in-flannel,poker-pro,cafe-customer
woman,lady,wife,girlfriend,sister,female,actress,heroine,mother,mom,mum,aunt|player-in-a-cardigan,teen-audience-member,opera-soprano
people,crowd,audience,mob,onlookers,passengers,bystanders|suburban-resident,player-in-a-cardigan,player-in-flannel,game-master,poker-pro,cafe-customer,standing-worker-on-a,graduate-student,teen-player,passenger,villager,hiker-visitor,visitor-with-badge,arriving-hotel-guest
kid,child,boy,son|neighborhood-child,schoolkid,waving-child
girl,daughter,little girl|kite-kid-2,kite-kid
baby,toddler|neighborhood-child
teenager,teen|teen-player
old man,grandpa,grandfather,elderly man|arriving-hotel-guest,prospector
old woman,old lady,grandma,grandmother,elderly woman|elderly-audience-member,grandmother-in-a-rebozo
detective,investigator,private eye,spy,fbi agent|commuter,outlaw,cove-trader
businessman,boss,lawyer,agent,executive,politician,president,salesman,banker,bodyguard,secret agent,gangster,mobster,mafia|salaryman-commuter,casino-security-officer,pit-boss
businesswoman,secretary,receptionist,clerk,saleswoman|front-desk-clerk
cop,policeman,police officer,policewoman,officer,police|police-officer
security guard,guard,security|uniformed-floor-guard,guard
sheriff,deputy,ranger|sheriff,forest-ranger,park-ranger
cowboy,gunslinger|sheriff,outlaw
outlaw,bandit,robber,thief,burglar,criminal,villain,bad guy,killer,murderer,suspect|outlaw,hooded-cultist
waitress,maid|room-attendant
waiter,server|waiter,cocktail-server
bartender,barman|lounge-bartender,saloon-keeper
barista|barista
chef,cook,baker|carving-chef,parrilla-cook
doctor,physician|doctor,surgeon-in-scrubs
surgeon|surgeon-in-scrubs
nurse|ward-nurse
patient|patient-in-gown
paramedic|paramedic
scientist,professor,researcher|senior-scientist,bench-researcher
student,schoolgirl|school-student,graduate-student
teacher|parent-chaperone
farmer|farmer
fisherman,angler|fisherman-in-waders,lake-angler
firefighter,fireman|firefighter
construction worker,builder|construction-worker
worker,mechanic,engineer,plumber,electrician|aquarium-service-technician,tradesman
driver,chauffeur,pilot,captain,conductor|station-master,naval-officer
hiker,backpacker,camper|hiker,backpacker
tourist,traveler|slot-tourist,holidaymaker-in-a-sun
lifeguard|lifeguard
swimmer,surfer|swimmer-in-a-wetsuit
diver|scuba-diver
skier|skier
priest,preacher,pastor|preacher
monk|buddhist-monk
nun,bride|opera-soprano
groom,butler|opera-baritone,audience-gentleman
singer|lounge-crooner,opera-soprano
musician,guitarist|cueca-musician
dancer|china-cueca-dancer
magician|stage-magician
wizard,mage,sorcerer|human-mage
witch|kid-witch
king,emperor,noble|daimyo-lord
queen,princess|high-roller,opera-soprano
knight|armoured-knight-hero,broad-knight
samurai|samurai-warrior
ninja,assassin|mountaineer,halfling-assassin
soldier,warrior,spearman|spear-soldier,ashigaru-foot-soldier
archer|crossbowman
pirate|pirate-captain,pirate-deckhand
sailor|naval-officer,pirate-deckhand
villager,peasant,merchant|villager,merchant
beggar,homeless man,hobo|porter,prospector
dwarf|dwarf-berserker
elf|forest-bandit,elf-toymaker
hooded figure,cultist,grim reaper,cloaked figure|hooded-cultist
astronaut,spaceman|civic-security-officer
robot,android,droid,cyborg|robot_walker,maintenance-technician
big robot,giant robot,mech|mech
santa,santa claus|santa
zombie,undead|undead-seaman,teen-zombie
skeleton|skeleton-warrior
ghost,spirit|kid-in-a-bedsheet
vampire,dracula|stage-magician
demon,devil|demon
monster,creature,beast|bog-fiend
goblin,troll|goblin
orc,ogre|orc-brute
yeti,bigfoot,sasquatch|yeti
alien,extraterrestrial|alien_big
dragon|red-fire-dragon
werewolf|wendigo-hunter
dinosaur,t rex,tyrannosaurus,trex|tyrannosaurus
raptor|velociraptor
golem|furnace-golem
mermaid|deep-dweller
scarecrow|scarecrow
snowman|snowman
dog,puppy,hound|dog,farm-dog
cat,kitten|cat
horse,pony,stallion|horse
saddled horse,horse and saddle|saddled-horse
donkey,mule|donkey
cow,cattle|cow
bull,ox,buffalo|ox
pig,hog|pig
boar|thorn-boar
sheep,lamb|sheep
goat|goat
deer,stag,elk,moose|deer
wolf,coyote|wolf
fox|fox
bear|bear
lion,tiger|lion
elephant|elephant
giraffe|giraffe
zebra|zebra
camel|camel
rabbit,bunny,hare|rabbit
mouse,rat|rat
crocodile,alligator|crocodile
bird,seagull,gull,eagle,hawk|herring-gull
crow,raven|crow
pigeon,dove|pigeon
owl|owl
duck,goose|duck
chicken,rooster,hen|chicken
parrot|parrot
penguin|penguin
frog,toad|frog
fish|koi
shark|reef-shark
whale,dolphin|dolphin
octopus|octopus
jellyfish|jellyfish
turtle,tortoise|sea-turtle
crab|shore-crab
spider|tarantula
butterfly|butterfly
bee,wasp|honeybee
bat|bat
snake,worm|earthworm
car,sedan,automobile,vehicle|town-car,boxy-sedan-70s
sports car,race car,fast car,getaway car,supercar|wedge-coupe-80s
muscle car,mustang|muscle-car-60s
old car,classic car,vintage car|boxy-sedan-70s
convertible|convertible-60s
hatchback,small car|compact-hatchback,hatchback-80s
suv,jeep,4x4|family-crossover-suv
station wagon|station-wagon-70s
limo,limousine|stretch-limousine
taxi,cab|yellow-cab,city-taxi
police car,cop car,squad car,patrol car,cruiser|police-cruiser
van|boxy-delivery-van
minivan|family-minivan
camper,camper van,rv,motorhome|camper-van
trailer,caravan|camper-trailer
pickup,pickup truck,truck|suburban-pickup-truck,pickup-truck-70s
delivery truck,box truck,moving truck,semi,lorry,big rig,semi truck|delivery-truck
flatbed,tow truck|flatbed-delivery-lorry
dump truck|articulated-dump-truck
garbage truck|garbage-truck
fire truck,firetruck|fire-engine
ambulance|ambulance-van
hearse|vintage-hearse
bus,coach|city-bus
school bus|yellow-school-bus
food truck,ice cream truck|food-truck
motorcycle,motorbike,dirt bike|trail-bike-on-a
bicycle,bike|city-bicycle
moped,vespa|delivery-moped
scooter|scooter
tractor|compact-tractor
bulldozer|crawler-bulldozer
digger,excavator|tracked-excavator
crane|mobile-crane
tank|tank
train,locomotive|mainline-diesel-locomotive
steam train,steam engine|tender-steam-locomotive
train car,railway carriage|passenger-carriage
tram,streetcar,trolley car|city-tram
subway|railbus
carriage,stagecoach|stagecoach
wagon,covered wagon|buckboard-wagon
cart|wooden-cart
plane,airplane,aeroplane,jet,airliner,aircraft|narrow-body-airliner
private jet|business-jet
small plane,propeller plane|single-engine-light-aircraft
helicopter,chopper|helicopter
hot air balloon|hot-air-balloon
rocket,rocket ship|rocket
spaceship,spacecraft,ufo,flying saucer|speeder_a
boat,rowboat,row boat|rowboat
fishing boat|small-fishing-boat
sailboat,yacht|sailboat
canoe|wooden-canoe
kayak|lake-kayak
raft|swim-raft
ship,cargo ship|cargo-freighter
pirate ship,galleon,sailing ship|pirate-galleon
submarine|one-person-submarine
house,home|single-storey-ranch-house,split-level-house,two-storey-family-house
cottage|porch-front-cottage
cabin,log cabin|log-cabin
shack,hut|fisherman-shack
mansion,haunted house|haunted-victorian-house
farmhouse|gabled-farmhouse
barn|red-barn
shed|backyard-garden-shed
garage|detached-garage
apartment,apartments,apartment building,condo|prewar-apartment-house,apartment-block
building,office building,offices,office block|monolith-office-tower
skyscraper,tower block,high rise|art-deco-setback-tower
city,skyline,downtown,buildings,cityscape|art-deco-setback-tower,monolith-office-tower,apartment-block,office-tower,prewar-apartment-house
hotel|hotel
hospital,clinic|multi-storey-ward-block
school|public-school
bank|classical-bank
police station,station|country-station-building
fire station|fire-station
church|clapboard-church
chapel|stone-chapel
temple,shrine|buddhist-temple-hall
pagoda|tiered-pagoda
castle,fortress,palace|tenshu-keep
castle gate|castle-gatehouse
diner|street-diner
restaurant,cafe,coffee shop,bistro|corner-restaurant-unit,cafe-storefront-unit
shop,store,market,convenience store,bodega,supermarket,bakery|corner-shop,convenience-store
general store|general-store
saloon|saloon
bar,pub,tavern,nightclub,club|village-tavern
gas station,petrol station,service station|convenience-store
gas pump|gas-pump
movie theater,cinema,theatre,theater|movie-theater
motel|single-storey-ranch-house
warehouse,factory,hangar|dock-warehouse
lighthouse|old-lighthouse
windmill|windmill
water tower|water-tower
silo|grain-silo
greenhouse|greenhouse
tower,watchtower,lookout|lookout-watchtower
ruins|broken-stone-column
tent|canvas-ridge-tent,dome-tent
bridge|wooden-bridge
stone bridge|stone-viaduct-span
dock,pier,jetty|pier-deck-section
gate|wooden-gate
cemetery gate|cemetery-gate
wall,brick wall|x_wall
door,doorway|door-set-single-swing
window|x_window
stairs,staircase,steps|straight-stair-flight
escalator|escalator-flight
elevator,lift|lift-landing-door
bus stop,bus shelter|bus-shelter
subway entrance|subway-entrance
tree,trees|broadleaf-oak,oak-tree,maple-tree
oak|oak-tree
pine,pine tree,fir,evergreen|pine-tree,tall-pine-tree
forest,woods,pines|tall-pine-tree,pine-tree,broadleaf-oak
birch|birch-tree
dead tree,bare tree|dead-tree
apple tree|orchard-apple-tree
cherry tree,blossom tree|cherry-blossom-tree
christmas tree|front-yard-fir-tree
palm,palm tree,palms|palm-tree
willow|lakeside-swing-tree
bamboo|bamboo-stalk
cactus,cacti|saguaro-cactus
bush,shrub|round-bush,bush
hedge|clipped-boundary-hedge-run
flower,flowers,rose,tulip|flower-bed
sunflower|sunflower
reeds,cattails|cattail-reed
corn,cornfield|corn-crop
mushroom|mushroom
rock,rocks,stone|landscape-boulder,medium-rock
boulder|large-boulder
cliff,rock formation|rock-outcrop
stump,tree stump|tree-stump
log|fallen-log
mountain,mountains,hill,hills,volcano,butte,mesa|x_mountain
waterfall|frozen-waterfall
cave|smuggler-cave-mouth
fire,flames,explosion|x_fire
campfire,bonfire|open-campfire
haystack,hay bale,hay|hay-bale
sofa,couch|sofa
armchair,easy chair|armchair
chair,seat|dining-chair
office chair|office-chair
rocking chair|porch-rocking-chair
throne|looted-gilded-throne
stool,bar stool|bar-stool
bench,park bench|park-bench
table,dining table,kitchen table|dining-table
picnic table|picnic-table
coffee table|coffee-table
round table,cafe table|bistro-table
conference table|boardroom-table
poker table|poker-table
pool table|gaming-table
desk|office-desk
counter,bar counter,kitchen counter|diner-counter-run
reception,reception desk,front desk|reception-desk
booth,diner booth|diner-booth
bed|bed
hospital bed|hospital-bed
nightstand,bedside table|bedside-table
bookshelf,bookcase,shelf,shelves|alcove-bookcase
cabinet,cupboard|filing-cabinet
dresser,chest of drawers|chest-of-drawers
wardrobe,closet|wardrobe
fridge,refrigerator|fridge-freezer
stove,oven|commercial-range
sink|kitchen-sink
toilet|toilet
bathtub,bath,tub|bath
shower|shower-enclosure
mirror|dressing-mirror
lamp,floor lamp|floor-lamp
table lamp,desk lamp|table-lamp
chandelier|crystal-chandelier
rug,carpet|area-rug
curtain,curtains|curtain-panel
fireplace|smelting-furnace
piano|lounge-grand-piano
tv,television|flat-screen-television
jukebox|jukebox
plant,potted plant,houseplant|floor-houseplant
painting,picture,picture frame,poster|framed-wall-art
clock|wall-clock
street lamp,streetlight,street light,lamppost,lamp post|street-lamp
traffic light,stoplight,traffic signal|traffic-light
stop sign,road sign|street-sign-post
sign,signpost|signpost
billboard|rooftop-billboard
neon sign|neon-sign-pylon
telephone pole,power line,power pole,pole,utility pole|timber-utility-pole
flagpole,flag|beach-flag-pole
fire hydrant,hydrant|fire-hydrant
mailbox|curbside-mailbox
trash can,garbage can,bin|metal-trash-can
dumpster|construction-dumpster
parking meter|parking-meter
phone booth,telephone booth|phone-booth
payphone|payphone-stand
vending machine|vending-machine
atm|atm-terminal
traffic cone,cone|traffic-cone
barrier,roadblock,barricade|police-barricade
fence,railing|picket-fence-run
wooden fence|split-rail-fence-run
chain link fence|chain-link-fence-run
fountain|plaza-fountain
statue|standing-knight-statue
well|stone-well
swing,swing set|backyard-swing-set
slide|playground-slide
grave,gravestone,tombstone,headstone|carved-headstone
coffin,casket|coffin-prop
barrel|wooden-barrel
oil drum|oil-drum
crate,wooden box|wooden-crate
box,package,parcel,cardboard box|cardboard-delivery-box
treasure,treasure chest,chest|treasure-chest
safe,vault|iron-vault-safe
suitcase,luggage|suitcase
briefcase|briefcase
bag,sack|cargo-sack
basket|woven-storage-basket
bucket,pail|maintenance-bucket
ladder|scaffold-bay
wheelchair|wheelchair
stretcher,gurney|patient-trolley
umbrella|x_umbrella
parasol,beach umbrella|beach-parasol
lantern|hand-lantern
torch|torch-stake
candle|candle-spike-cluster
gun,pistol,handgun,revolver|pistol
rifle,shotgun,machine gun|rifle
sword|sword
katana|katana-in-scabbard
knife,dagger|knife
axe,hatchet|axe
bow,bow and arrow|bow
crossbow|crossbow
spear|spear
shield|shield
hammer|hammer
wrench|wrench
shovel,spade|shovel
pickaxe|mining-pickaxe
broom,broomstick|witch-s-broom
staff,cane,walking stick,wand|arcane-staff
fishing pole,fishing rod,rod,fishing line|x_rod
oar,paddle|hoe-canoe-paddle
phone,cell phone,smartphone,mobile|smartphone
laptop,computer|laptop
tablet|tablet
camera,film camera|follow-spot
spotlight|follow-spot
microphone,mic|vintage-microphone-stand
headphones|headphones
book,books|spellbook
paper,papers,letter,note,map|campaign-map-scroll
newspaper|paper-stack
money,cash|banded-cash-bundle
coin,gold|gold-coin
crystal,gem,diamond|cut-diamond
guitar|guitar
drum|war-drum-on-stand
bottle,beer,wine|wine-bottle
cup,mug,coffee|coffee-cup
glass,drink|stemmed-wine-glass
plate|serving-tray
burger,hamburger|hamburger
pizza|pizza-slice
hot dog|hotdog
fries|hotdog
donut,doughnut|donut
cake,birthday cake|layer-cake
cupcake|cupcake
ice cream|ice-cream-cone
apple|apple
banana|banana
pumpkin|pumpkin
jack o lantern|jack-o-lantern
watermelon|watermelon-slice
bread|bread-loaf
ball,football,basketball|beach-ball
basketball hoop|driveway-basketball-hoop
skateboard|skateboard
snowboard,skis,ski|ski-and-pole-stack
surfboard|stand-up-paddleboard
anchor|ship-anchor
ship wheel,helm|ship-s-wheel
bomb,dynamite,grenade|cannonball
cannon|deck-cannon
balloon,balloons|x_balloon
kite|volantin
teddy bear,toy|sack-of-toys
present,gift|big-wrapped-present
skull|sugar-skull
target|floor-target-ring
satellite dish,antenna|rooftop-antenna-mast
air conditioner|air-con-unit
generator,machine|site-generator
scaffolding|scaffold-bay
railroad track,train tracks,tracks,rails|straight-track
crossing|level-crossing`;
const BUILT = [['x_mountain', 'Mountain', 'n', 180, 90, 90], ['x_wall', 'Wall', 'b', 6, 3, .3], ['x_window', 'Window', 'b', 1.3, 1.5, .2], ['x_fire', 'Fire', 'n', 1, 1.2, 1], ['x_umbrella', 'Umbrella', 'p', 1.1, 1.1, 1.1], ['x_balloon', 'Balloon', 'p', .4, 1.6, .4], ['x_rod', 'Fishing rod', 'p', .1, 2.4, .1], ['x_human', 'Lifelike person', 'c', .6, 1.68, .35]];

export const norm = s => (s || '').toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
const DICT = {};
// First names read as people even when there is no script to say so
const MEN = 'adam alan albert alex andrew andy anthony arthur ben bill billy bob brad brian carl carlos charlie chris daniel dan dave david dennis derek doug dylan eddie edward eric ethan evan frank fred gary george greg harry henry howard ian isaac jack jacob jake james jason jeff jerry jim jimmy joe joel john johnny jonathan jose joseph josh juan justin karl keith ken kenny kevin kyle larry leo liam logan louis lucas luis luke marcus mario martin matt matthew michael miguel mike nathan neil nick noah oliver oscar owen patrick paul pedro pete peter phil philip ralph ray richard rick rob robert roger ron ryan sam scott sean simon stan steve steven stuart ted thomas tim todd tom tommy tony travis tyler victor vince vincent walter wayne william zach';
const WOMEN = 'abby alice alicia amanda amy andrea angela anna anne annie ashley barbara becky beth betty brenda carla carol caroline catherine chloe christina cindy claire claudia clara danielle debbie deborah denise diana diane donna dorothy elena elizabeth ella ellen emily emma erica erin eva fiona gina hannah heather helen isabel jane janet jenna jennifer jenny jessica jill joan joanna julia julie karen kate katie kelly kim laura lauren linda lisa lucy maggie margaret maria marie martha mary megan melissa mia michelle molly monica nancy naomi natalie nicole nina nora olivia pam patricia paula rachel rebecca rita sandra sara sarah sharon sophia sophie stella stephanie sue susan tara teresa tina tracy vanessa wendy zoe';
export function setLibrary(rows) { // [id, name, kind, width, height, depth, pack]
  CATALOG = [...rows, ...BUILT].map(([id, name, kind, w, h, d, pack], i) => ({ id, name, kind, w, h, d, pack, i, words: norm(name + ' ' + id.replace(/[-_]/g, ' ')) }));
  byId = Object.fromEntries(CATALOG.map(c => [c.id, c]));
  for (const l of WORDS.trim().split('\n')) { const [names, ids] = l.split('|'), list = ids.split(',').filter(i => byId[i]); if (list.length) names.split(',').forEach(n => { DICT[n] ??= { ids: list }; }); }
  for (const [k, v] of Object.entries(SPECIAL)) for (const n of v.split(',')) DICT[n] = { special: k };
  for (const [as, l] of [['man', MEN], ['woman', WOMEN]]) for (const n of l.split(' ')) if (DICT[as]) DICT[n] ??= DICT[as];
  VOCAB = null;
}
export const wordList = () => Object.keys(DICT);
export const badWords = () => WORDS.trim().split('\n').flatMap(l => l.split('|')[1].split(',')).filter(i => !byId[i]);
export const niceName = id => byId[id]?.name || id;

// Labels that shape the set instead of adding a model. GROUND ones are painted where they are drawn.
const SPECIAL = {
  horizon: 'horizon,horizon line,eye line', sun: 'sun,sunlight', sunset: 'sunset,sunrise,dusk,dawn,golden hour', moon: 'moon,full moon', night: 'night,night sky,stars,star,dark sky,shooting star,planet,earth,space,outer space',
  cloud: 'cloud,clouds', fog: 'fog,mist,smoke,haze,foggy,steam,dust,dust cloud,smoke from chimney', rain: 'rain,storm,raining', snowfall: 'snowing,snowfall,blizzard,snow falling,falling snow,snowflakes,snowstorm,snow storm', sky: 'sky,blue sky',
  road: 'road,street,highway,parking lot,runway,asphalt,freeway,intersection,crosswalk,city street,desert road', path: 'path,trail,sidewalk,driveway,pavement,alley,alleyway,plaza', river: 'river,stream,creek,canal',
  grass: 'grass,field,wheat field,football field,lawn,meadow,park,ground,bank,riverbank,island,land', sand: 'sand,moon surface,mars surface,crater,beach,desert,dunes,shore', dirt: 'dirt,mud,soil', snow: 'snow,ice', water: 'water,sea,ocean,lake,wave,big wave,waves,pool,swimming pool,pond,swamp,rapids',
  floor: 'floor,indoors,interior,wood floor,floorboards,tile floor',
  room: 'room,wall,walls,back wall,side wall,room corner,corner,corner of room,corner of the room,wall corner,walls and floor,wall and floor,wall and door,wall and doorway,wall with door,wall with doorway,walls and door,wall and window,wall with window,wall line,doorway,hallway,corridor,hospital room,bedroom,living room,kitchen,bathroom,classroom,office,cell walls,room walls,interior walls,ceiling,doorframe,door frame,attic,basement,gym',
  rays: 'light,lights,light ray,light rays,ray of light,rays of light,light beam,light beams,beam,beams,beam of light,sunbeam,sunbeams,sun beam,sun rays,sunrays,sunray,god rays,shaft of light,light shaft,light from door,light from window,light from doorway,moonlight,moonbeam,flashlight beam,headlight beam,headlights,spotlight beam,ufo beam,streaming light,laser,lasers',
  blood: 'blood,blood pool,pool of blood,puddle of blood,blood stain,blood splatter', puddle: 'puddle,puddles,spill',
  skip: 'shadow,shadows,shade,arrow,camera move,movement,motion lines,action lines,note,notes,text,border,darkness,dark',
};
export const GROUND = new Set(['road', 'path', 'river', 'grass', 'sand', 'dirt', 'snow', 'water', 'floor']);

export const POSES = {
  stand: 'stand,standing,waiting', walk: 'walk,walking,walks,strolling,entering,leaving,marching,pacing', run: 'run,running,runs,chasing,fleeing,sprinting,escaping',
  sit: 'sit,sitting,sits,seated,riding', drive: 'driving,drives', kneel: 'kneel,kneeling,proposing,praying', crouch: 'crouch,crouching,hiding,sneaking,ducking', point: 'point,pointing',
  wave: 'wave,waving', handsup: 'hands up,surrender,surrendering,cheering,celebrating,arms up', aim: 'aim,aiming,shooting', phone: 'on the phone,on phone,calling,phoning',
  crossed: 'arms crossed,crossed arms,angry', fight: 'fight,fighting,punching,boxing', lie: 'lying,lying down,dead,sleeping,asleep,body,unconscious,laying',
  jump: 'jump,jumping,leaping', fall: 'fall,falling', dance: 'dance,dancing', climb: 'climb,climbing', fish: 'fishing', carry: 'carrying', drink: 'drinking,eating', lean: 'leaning,looking down', hug: 'hugging,kissing',
};
export const POSE_NAMES = { drawn: 'As I drew it', stand: 'Standing', walk: 'Walking', run: 'Running', sit: 'Sitting', drive: 'Driving', kneel: 'Kneeling', crouch: 'Crouching', point: 'Pointing', wave: 'Waving', handsup: 'Hands up', aim: 'Aiming', phone: 'On the phone', crossed: 'Arms crossed', fight: 'Fighting', lie: 'Lying down', jump: 'Jumping', fall: 'Falling', dance: 'Dancing', climb: 'Climbing', fish: 'Fishing', carry: 'Carrying', drink: 'Drinking', lean: 'Leaning in', hug: 'Hugging' };
const FACE = { left: 'left,facing left', right: 'right,facing right', back: 'away,facing away,from behind,back turned,back to us', front: 'facing camera,toward camera,towards us,facing us' };
const COLORS = { red: '#c0302a', crimson: '#a01c2c', orange: '#e07b1a', yellow: '#e2b41c', gold: '#c9a13a', green: '#3c8a4c', teal: '#1b8a92', blue: '#2f63b0', navy: '#22305a', purple: '#6f3d9a', pink: '#d8689f', brown: '#76502f', tan: '#c2a077', beige: '#d6c4a0', white: '#eeeae2', grey: '#83878a', gray: '#83878a', silver: '#b4b9bd', black: '#1e1f22' };
const NUM = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, several: 4, few: 3 };
const has = (t, list) => list.split(',').find(w => (' ' + t + ' ').includes(' ' + w + ' '));
const one = w => [w, w.replace(/ies$/, 'y'), w.replace(/ves$/, 'f'), w.replace(/men$/, 'man'), w.replace(/children$/, 'child'), w.replace(/es$/, ''), w.replace(/s$/, '')];
export const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

function lookup(s) { // longest phrase wins, the last one if there are several
  const w = s.split(' ');
  for (let n = Math.min(4, w.length); n; n--) for (let i = w.length - n; i >= 0; i--) for (const q of one(w.slice(i, i + n).join(' '))) if (Object.hasOwn(DICT, q)) return { ...DICT[q], used: n, end: i + n, plural: q !== w.slice(i, i + n).join(' ') };
}
const STOP = new Set('a an the of and with in on at to his her its my our their big small little old new very some tall short red blue green black white yellow brown grey gray pink purple orange dark light left right'.split(' '));
// Words after the thing itself that say how it is, not what it is: "car crash", "woman sleeping", "door open"
const LOOSE = new Set([...STOP, ...'crash crashed wreck open closed up down away close closeup cu ecu silhouette here there far near background foreground back front inside outside alone together asleep dead angry sad happy scared tired drunk hurt injured upside overhead side left right row line pair group left'.split(' ')]);
const loose = w => LOOSE.has(w) || /(ing|ed|ly)$/.test(w) || /^\d+$/.test(w);
const sure = (h, s) => { if (!h) return null; const w = s.split(' '); let n = w.length; while (n > h.end && loose(w[n - 1])) n--; return n <= h.end ? h : null; }; // "police tape" is not police
const TAIL = /(-run|-module|-\d|-unit|-bay|-in-a|-on-a|-crop|-2|-3)$/;
function byName(s) { // the library's own names: every word of the label must appear, and the thing itself must be the last word
  const w = s.split(' ').filter(x => x && !STOP.has(x)); if (!w.length) return null; let best = null, score = 0; const last = one(w.at(-1)).filter(q => q.length > 2);
  for (const c of CATALOG) { const t = c.words.split(' '), end = c.id.replace(TAIL, '').split(/[-_]/).at(-1); if (!w.every(x => one(x).some(q => q.length > 2 && t.includes(q)))) continue; if (!last.includes(end) && w.length < 2) continue; const v = 1 + w.length / (new Set(t).size * 4) + (last.includes(end) ? .2 : 0); if (v > score) { score = v; best = c; } }
  return best && { ids: [best.id], used: w.length, score };
}

// "tired cop running left" -> { id, pose:'run', face:'left', tint, many, words }
export function readLabel(label, cast = [], looks = {}) {
  const r = readWords(label, cast, looks); if (!r) return r; const sure = !!(r.id || r.special || r.who);
  const fixed = spell(r.words, [...cast, ...Object.keys(looks)], sure); if (fixed === r.words) return r;
  return { ...readWords(fixed, cast, looks), text: r.text, spelled: fixed };
}
// Typing slips: each word nobody knows becomes the closest word that somebody does
const PARTS = new Set(); export const knowWords = l => { for (const w of l) PARTS.add(w); }; let VOCAB = null;
function vocab() {
  if (VOCAB) return VOCAB; const v = new Map(), add = (w, c) => { if (w.length > 2 && !(v.get(w) <= c)) v.set(w, c); };
  for (const k of Object.keys(DICT)) for (const w of k.split(' ')) add(w, 0); for (const w of PARTS) add(w, .1); for (const k of Object.values(POSES).concat(Object.values(FACE))) for (const w of k.split(/[ ,]/)) add(w, .1); for (const w of [...Object.keys(COLORS), ...Object.keys(NUM), ...LOOSE]) add(w, .2);
  for (const w of 'holding carrying with wearing looking talking toward towards behind next front'.split(' ')) add(w, .2); for (const c of CATALOG) for (const w of c.words.split(' ')) if (/^[a-z]+$/.test(w)) add(w, .45); return VOCAB = v;
}
function slips(a, b, max) { // letters added, lost, wrong or swapped
  if (Math.abs(a.length - b.length) > max) return 9; let p2, p = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) { q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) q[j] = Math.min(q[j], p2[j - 2] + .8); } p2 = p; p = q; } return p[b.length];
}
export function spell(text, names = [], careful = false) { // careful: the label already means something, so only plain slips are mended
  const v = vocab(), who = names.flatMap(n => norm(n).split(' ')); return text.split(' ').map(w => {
    if (w.length < 3 || /\d/.test(w) || one(w).some(q => v.has(q)) || who.includes(w)) return w; const max = w.length < 7 ? 1 : 2; let best = w, low = max + .75;
    for (const [q, c] of [...v, ...who.map(n => [n, 0])]) { const d = slips(w, q, max); if (d > max || (careful && (c > .2 || q[0] !== w[0] || d > (w.length < 6 ? .8 : 1))) || (w.length < 4 && (c || (d === 1 && (q.length < 4 || q[0] !== w[0]))))) continue; const t = d + c + (q[0] === w[0] ? 0 : .5) + (q.at(-1) === w.at(-1) ? 0 : .1); if (t < low) { low = t; best = q; } } return best;
  }).join(' ');
}
function readWords(label, cast, looks) {
  const t = norm(label); if (!t) return null;
  const out = { text: label.trim(), words: t };
  for (const [k, v] of Object.entries(POSES)) if (has(t, v)) out.pose = k;
  for (const [k, v] of Object.entries(FACE)) if (has(t, v)) out.face = k;
  const held = t.match(/\b(?:with|holding|carrying|has|aiming|pointing|swinging|flying|plays|playing|reading) (?:a |an |the |his |her |two )?(.+?)(?: (?:in|on|at|and|by|near|walking|running|sitting) .*)?$/);
  if (held) { const h = lookup(held[1]) || byName(held[1]); if (h?.ids && byId[h.ids[0]] && /[pn]/.test(byId[h.ids[0]].kind) && Math.max(byId[h.ids[0]].h, byId[h.ids[0]].w, byId[h.ids[0]].d) < 2.6) out.hold = h.ids[0]; }
  if (/pistol|rifle/.test(out.hold || '')) out.pose ??= 'aim'; if (out.pose === 'aim') out.hold ??= 'pistol'; if (out.pose === 'phone') out.hold ??= 'smartphone'; if (out.pose === 'drink') out.hold ??= 'coffee-cup'; if (out.pose === 'fish') out.hold ??= 'x_rod';
  if (/\b(close ?up|closeup|cu|ecu)\b/.test(t)) out.close = true;
  const col = t.match(new RegExp('\\b(?:dark |light |bright )?(' + Object.keys(COLORS).join('|') + ')\\b')); if (col) out.tint = COLORS[col[1]];
  const head = t.split(/ (?:with|in|on|by|near|against|beside|inside|through|along|across|leaning|holding|carrying|at|next|behind|from|and|under|of|who|has|wearing|to|towards|over|reading|playing|flying|swinging) /)[0];
  const n = head.match(new RegExp('\\b(' + Object.keys(NUM).join('|') + '|\\d{1,2})\\b')); if (n) out.many = Math.min(24, NUM[n[1]] || +n[1]);
  // Script names win over loose words: "Rose" is a person when the script has a ROSE
  const who = cast.concat(Object.keys(looks)).filter(c => (' ' + head + ' ').includes(' ' + norm(c) + ' ')).sort((a, b) => b.length - a.length)[0];
  if (who) { out.who = who.toUpperCase(); if (looks[out.who]) return { ...out, id: looks[out.who], seed: out.who }; }
  if (/\b(suit|tuxedo|tie)\b/.test(t) && /\b(man|guy|men)\b/.test(head)) { const d = DICT.businessman; return { ...out, tint: undefined, id: d.ids[0], ids: d.ids }; }
  const pick = (h, seed) => h.special ? { special: h.special } : { id: h.ids[hash(seed) % h.ids.length], ids: h.ids };
  const bare = head.split(' ').filter(w => !STOP.has(w)).join(' ') || head, a = sure(lookup(head), head), b = byName(head), whole = head !== t && sure(lookup(t), t), hit = whole && whole.end === whole.used && whole.used > (a?.used || 0) && !out.pose ? whole : b && b.used > (a?.used || 0) && a?.used !== bare.split(' ').length ? b : a || b || (head === t ? null : sure(lookup(t.replace(out.hold ? held?.[1] || '' : '', ' ').trim()), t));
  if (who && !(hit?.ids && /[cka]/.test(byId[hit.ids[0]]?.kind))) return { ...out, ...pick(DICT.man, out.who), seed: out.who };
  if (hit) {
    if (/\b(crowd|audience|mob|onlookers|forest|woods|cornfield|skyline|city|cityscape|buildings)\b/.test(head) && !hit.special) out.crowd = true; else if (hit.plural && !hit.special && /[ckanv]/.test(byId[hit.ids[0]].kind) || /\bpeople\b/.test(head)) out.some = true;
    return { ...out, ...pick(hit, out.who || head), seed: out.who };
  }
  if (out.pose) return { ...out, ...pick(DICT.man, head) };
  return { ...out, id: null };
}
// The look a character gets from their description in the script ("a waitress")
export function castLook(role) { const r = role && readLabel(role.split(/,| who | works | working /)[0]) || null; return r?.id && byId[r.id]?.kind === 'c' ? r.id : null; }
// Ids saved by the first version of this tool ("x_person", "police_car") still find a model
export function known(id) { if (!id || byId[id]) return id; const r = readLabel(id.replace(/^[xf]_/, '').replace(/_/g, ' ')); return r?.id && byId[r.id] ? r.id : DICT.person.ids[0]; }

export function search(q, n = 60) {
  q = norm(q); if (!q) return []; const w = q.split(' '), a = DICT[q]?.ids || [], s = c => { const at = a.indexOf(c.id); if (at >= 0) return at - 50; const t = ' ' + c.words + ' '; if (!w.every(x => t.includes(x))) return 99; return (w.every(x => t.includes(' ' + x + ' ')) ? 0 : 9) + c.words.length / 40; };
  return CATALOG.map(c => [s(c), c]).filter(x => x[0] < 99).sort((x, y) => x[0] - y[0]).slice(0, n).map(x => x[1]);
}
