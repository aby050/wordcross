// Word bank for generated crosswords: ANSWER|clue. Easy, everyday vocabulary.
import nature from './bank/nature';
import home from './bank/home';
import people from './bank/people';
import activity from './bank/activity';
import things from './bank/things';
import verbs from './bank/verbs';
import describe from './bank/describe';
import food from './bank/food';
import travel from './bank/travel';
import music from './bank/music';
import sport from './bank/sport';
import space from './bank/space';
import sea from './bank/sea';
import tales from './bank/tales';

const RAW = `
ACE|Top card in a suit
ACT|Perform on stage
ADD|Put together, in maths
AGE|Number of birthdays
AIR|What we breathe
ANT|Tiny picnic pest
APE|Gorilla or chimp
ARM|Limb with an elbow
ART|Paintings and sculpture
ASH|What's left after a fire
BAT|Cricket or baseball club
BED|Place to sleep
BEE|Honey maker
BUS|Big public transport vehicle
CAT|Purring pet
COW|Farm animal that moos
CUP|Mug for tea
DOG|Loyal pet that barks
EAR|Organ for hearing
EGG|Breakfast item from a hen
EYE|Organ for seeing
FAN|Keeps you cool in summer
FOX|Sly woodland animal
GEM|Precious stone
HAT|Head covering
ICE|Frozen water
INK|Pen fluid
JAM|Fruit spread
KEY|Opens a lock
LEG|Limb with a knee
MAP|Guide for a traveller
MUD|Wet soil
NET|Goal mesh
NUT|Squirrel's snack
OAK|Tree that grows acorns
OIL|Cooking liquid
OWL|Night bird that hoots
PEN|Writing tool
PIE|Baked dish with a crust
RAT|Large rodent
RED|Colour of a ruby
SEA|Large body of salt water
SKY|Where clouds float
SUN|Our nearest star
TEA|Drink brewed from leaves
TEN|Number after nine
TOE|Digit on a foot
TOY|Child's plaything
VAN|Delivery vehicle
WEB|Spider's home
ZOO|Place to see lions
AREA|Region or zone
ARMY|Soldiers
BAKE|Make bread in an oven
BALL|Round toy
BANK|Place to keep money
BEAR|Grizzly or polar
BELL|It rings
BIRD|Feathered flyer
BOAT|Small vessel
BONE|Part of a skeleton
BOOK|Novel, e.g.
CAKE|Birthday dessert
CARD|Birthday greeting
CART|Shopping trolley
CAVE|Bat's home
CITY|Big town
COAT|Winter jacket
CODE|Secret message system
COIN|Metal money
CORN|Popcorn grain
DARK|Without light
DATE|Day on a calendar
DEER|Animal with antlers
DESK|Work table
DICE|Cubes in board games
DOOR|Way into a room
DUCK|Bird that quacks
EAST|Where the sun rises
ECHO|Repeated sound in a canyon
EDGE|Border or brink
FARM|Place with a barn
FIRE|Flames
FISH|Swimmer with gills
FLAG|National banner
FROG|Pond hopper
GAME|Chess or tennis
GATE|Entrance in a fence
GIFT|Present
GOAL|Aim or target
GOLD|Olympic winner's medal
HAIR|It grows on your head
HAND|It has five fingers
HEAT|Warmth
HILL|Small mountain
HOME|Where the heart is
IDEA|Bright thought
IRON|Flattens creases
ISLE|Small island
JAZZ|Music with improvisation
KING|Chess piece to checkmate
KITE|Flies on a string
LAKE|Inland body of water
LAMP|Bedside light
LEAF|It falls in autumn
LION|King of the jungle
LOCK|Opened with a key
MAIL|Letters and parcels
MILK|White dairy drink
MOON|It has phases
NAIL|Hammered into wood
NEST|Bird's home
NOTE|Short written message
OVEN|Kitchen appliance for roasting
PARK|Green space in a city
PEAR|Fruit shaped like a bell
PINK|Colour of a flamingo
PLAY|Have fun
POEM|Verse
RAIN|Falls from clouds
RICE|Grain in sushi
RING|Wedding band
ROAD|Street
ROCK|Stone
ROSE|Thorny flower
SAIL|Catches wind on a boat
SALT|Seasoning in the sea
SAND|Beach material
SEED|It grows into a plant
SHIP|Ocean liner
SHOE|Footwear
SNOW|White winter flakes
SOAP|Used for washing
SONG|Tune with words
SOUP|Bowl of broth
STAR|Twinkler at night
TAIL|Dog wags it
TEAM|Group of players
TENT|Camping shelter
TIDE|Sea's rise and fall
TIME|Clocks keep it
TREE|Oak or pine
WAVE|Surfer's ride
WIND|Moving air
WOLF|Howling animal
WORD|Unit of language
YARN|Knitting thread
ZERO|Nothing
ALARM|Morning wake-up call
ANGEL|Winged messenger
APPLE|Fruit that keeps the doctor away
ARENA|Stadium
BEACH|Sandy shore
BERRY|Small juicy fruit
BLAST|Explosion
BOARD|Chess surface
BRAIN|Organ of thought
BREAD|Loaf
BRICK|Building block of clay
CABIN|Cottage in the woods
CAMEL|Desert animal with humps
CANDY|Sweets
CHAIR|Seat with a back
CHESS|Game of kings and queens
CLOCK|It tells the time
CLOUD|White puff in the sky
CORAL|Reef builder
CROWN|Royal headwear
DANCE|Move to music
DREAM|Night-time story in your head
EAGLE|Bird of prey
EARTH|Our planet
FEAST|Big meal
FIELD|Meadow
FLAME|Candle light
FLOOR|You walk on it
FRUIT|Apple or pear
GAMER|Video game fan
GHOST|Spooky spirit
GIANT|Very large person
GLASS|Window material
GRAPE|Fruit for wine
GRASS|Lawn plants
HEART|Organ that pumps blood
HONEY|Bee's sweet product
HORSE|Animal with a mane
HOTEL|Place to stay on holiday
HOUSE|Home
JUICE|Orange drink
KNIFE|Cutting utensil
LEARN|Study
LEMON|Sour yellow fruit
LIGHT|Opposite of dark
LUNCH|Midday meal
MAGIC|Wizard's power
MANGO|Tropical orange fruit
MATCH|Strike to make fire
MONEY|Cash
MOUSE|Computer pointer
MUSIC|Songs and tunes
NIGHT|Time for the moon
NORTH|Direction on a compass
OCEAN|Pacific or Atlantic
OLIVE|Martini fruit
ONION|Vegetable that makes you cry
PAINT|Artist's colour
PAPER|Sheet to write on
PARTY|Celebration
PASTA|Spaghetti, e.g.
PEARL|Gem from an oyster
PIANO|Instrument with keys
PIZZA|Italian pie
PLANE|It flies passengers
PLANT|Green growing thing
QUEEN|Chess piece that moves anywhere
QUIET|Silent
RADIO|Plays music and news
RELAX|Take it easy
RIVER|Flowing water
ROBOT|Machine helper
SALAD|Bowl of greens
SCORE|Points in a game
SHARP|Keen, like a knife
SHEEP|Wool animal
SHELL|Beach find
SKILL|Ability
SMILE|Happy face
SNAKE|Slithering reptile
SOLVE|Figure out
SPACE|Where astronauts go
SPOON|Soup utensil
STONE|Pebble
STORM|Thunder and lightning
SUGAR|Sweetener
TABLE|Dining furniture
TEACH|Educate
TIGER|Striped big cat
TOAST|Browned bread
TOWER|Tall building
TRAIN|Runs on rails
TRUCK|Big lorry
WATER|H2O
WHALE|Largest sea mammal
WHEEL|It turns on an axle
WORLD|Planet Earth
ZEBRA|Striped horse
BANANA|Yellow curved fruit
BASKET|Picnic carrier
CAMERA|Takes photos
CANDLE|Wax light
CARROT|Orange vegetable
CASTLE|Knight's fortress
CIRCLE|Round shape
CLOVER|Four-leaf lucky plant
COFFEE|Morning brew
COOKIE|Sweet baked treat
DESERT|Sandy dry place
DINNER|Evening meal
DOCTOR|Medical professional
DRAGON|Fire-breathing beast
FLOWER|Bloom
FOREST|Lots of trees
GARDEN|Flower beds
GUITAR|Six-string instrument
ISLAND|Land surrounded by sea
JUNGLE|Tropical forest
LETTER|A, B or C
MARKET|Place to shop
MEMORY|Ability to remember
MIRROR|It reflects
PENCIL|Writing tool with lead
PLANET|Mars or Venus
POTATO|Chip source
PUZZLE|Crossword, e.g.
RABBIT|Long-eared pet
ROCKET|Spacecraft
SCHOOL|Place to learn
SILVER|Second-place metal
SPIDER|Eight-legged web spinner
SUMMER|Hottest season
TEMPLE|Place of worship
TOMATO|Red salad fruit
TURTLE|Shelled reptile
WINTER|Coldest season
WIZARD|Magic user
`;

export const THEME_NAMES = {
  nature: 'Nature', home: 'Home', people: 'People', food: 'Food & Drink', travel: 'Travel', music: 'Music',
  sport: 'Sport', space: 'Space & Science', sea: 'The Sea', tales: 'Fairy Tales',
} as const;
export type ThemeKey = keyof typeof THEME_NAMES;
export type Clue = { word: string; clue: string };

const parse = (block: string): Clue[] => {
  const seen = new Set<string>();
  return block.trim().split('\n').flatMap((line) => {
    const [word, clue] = line.split('|');
    if (!clue || !/^[A-Z]{3,9}$/.test(word) || seen.has(word)) return [];
    seen.add(word);
    return [{ word, clue: clue.trim() }];
  });
};

/** One pool per topic. A word may sit in two topics with a clue written for each. */
export const THEME_CLUES: Record<ThemeKey, Clue[]> = {
  nature: parse(nature), home: parse(home), people: parse(people), food: parse(food), travel: parse(travel), music: parse(music),
  sport: parse(sport), space: parse(space), sea: parse(sea), tales: parse(tales),
};

/** Topics that share a lot of words, so they are never offered side by side as a guess. */
const CLOSE: [ThemeKey, ThemeKey][] = [['nature', 'sea'], ['nature', 'space'], ['home', 'food'], ['travel', 'sea'], ['people', 'music'], ['people', 'sport'], ['people', 'tales'], ['home', 'music']];
export const tooClose = (a: ThemeKey, b: ThemeKey) => CLOSE.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

/** Every word once (first clue wins), for the mixed levels. */
export const CLUES: Clue[] = (() => {
  const seen = new Set<string>();
  return [RAW, food, travel, music, sport, space, sea, tales, nature, home, people, activity, things, verbs, describe]
    .flatMap(parse).filter((c) => !seen.has(c.word) && seen.add(c.word));
})();
