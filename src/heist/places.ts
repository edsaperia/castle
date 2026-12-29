// What each room of a castle is, as a player would know it: by what can be seen in it. A kitchen by its big hearth, a
// chapel by its altar, a library by its tall bookcases. Read from the castle's own furniture, so the words are true.
import type { Level } from '../player/level';
import { isRoom } from '../castle/storeys';
import { trainIn } from '../castle/machines/clockTrain';
import { liftPlaceOf } from '../castle/machines/liftPlace';
import type { HeistStop } from './ask';
import type { DressedCastle } from '../castle/dressCastle';
import { prizeUp } from '../castle/crown';
import { propsOf } from '../castle/features';
import type { Furnishing, FurnishingKind, Model } from '../castle/furnish';
import type { LampKind } from '../castle/lamps';
import type { Room } from '../floorplan/floorPlan';
import { prizeRoomOf } from '../floorplan/strongroom';
import { GREAT_PRIZES, isGreatPrize, type ThingKind } from '../play/carry';
import { isPlural, LOOT, prizeOf } from './loot';
import { placeOn } from './placeOn';
import type { PaintingSubject } from '../paintingFitting';
import type { Sign } from './signs';

/** Something to be picked up that a room has, on what, and where its foot is in the drawing's coordinates. */
export interface Source { kind: ThingKind; on: string; at: { x: number; y: number; z: number }; /** How far round it is turned, to face as its table does. */ turn?: number }

export interface NamedRoom {
  room: string;
  floor: number;
  kind: Room['kind'];
  /** What it is called, without "the": "kitchen", "library on the first floor". */
  name: string;
  /** Whether that name is the castle's only one: "the kitchen". Otherwise it is "a" guard room. */
  isOnly: boolean;
  /** Its name without its floor, for passing it on the way: "a court", "the open stairwell". */
  short: string;
  isOnlyShort: boolean;
  /** How to know it on arrival: "the big hearth". Rooms with nothing to tell them by have none. */
  landmark: string | undefined;
  /** Whether it is worth naming on the way: a corridor or a store room is not. */
  isNotable: boolean;
  /** For a room or a corridor with no name of its own: "a room with a bed", by each thing to see in it, what is seen best first, and where such things are, in plan. */
  sights: readonly { words: string; at: readonly { x: number; y: number }[]; /** What nearly every room has, and so tells none by: a torch, a window. */ isCommon?: true }[];
  source?: Source;
  /** In a great kitchen, its other tables: where something can lie that has no place in the hall. */
  spare?: readonly Omit<Source, 'kind'>[];
}

/** What a room's furniture says it is: its name, how to know it, and what can be taken from it, from what. */
interface Reading { name: string; landmark: string; take?: { kind: ThingKind; /** What else a heist may ask for there. */ or?: ThingKind; from: readonly FurnishingKind[]; on: string } }

const standOf = (prize: ThingKind): string => `${isPlural(prize) ? 'their' : 'its'} stand`;
/** Where the great prize's own name goes. */
const PRIZE = 'the great prize on its stand';
/** The top room: only where the crown is, is it the crown room. Or the strongroom, which is a vault to everybody. */
const topRoomOf = (prize: ThingKind, isVault = false) => ({ name: isVault ? 'vault' : prize === 'Crown' ? 'crown room' : 'treasure room', landmark: `the ${LOOT[prize]!.name} on ${isVault && prize === 'Crown' ? 'its hook' : standOf(prize)}` });

type Counts = ReadonlyMap<FurnishingKind, number>;
const has = (counts: Counts, kind: FurnishingKind, least = 1) => (counts.get(kind) ?? 0) >= least;

/** The first that fits, in this order: what tells a room apart best comes first. */
const isCorridor = ({ kind }: Room) => kind === 'corridor';
const READINGS: readonly { fits(counts: Counts, room: Room): boolean; reading: Reading }[] = [
  // A corridor, by what hangs in it or lies along it: most have nothing, and are not named.
  // A poorer house's (src/castle/means.ts), which has no pictures: before its hangings, which are all alike.
  { fits: (c, room) => isCorridor(room) && has(c, 'Brooms'), reading: { name: 'corridor with the brooms', landmark: 'the brooms on the wall' } },
  { fits: (c, room) => isCorridor(room) && has(c, 'Herbs'), reading: { name: 'corridor with the onions', landmark: 'the strings of onions' } },
  { fits: (c, room) => isCorridor(room) && has(c, 'Cloaks'), reading: { name: 'corridor with the cloaks', landmark: 'the cloaks on their pegs' } },
  { fits: (c, room) => isCorridor(room) && has(c, 'Drawings'), reading: { name: 'corridor with a child’s drawings', landmark: 'the child’s drawings' } },
  { fits: (c, room) => isCorridor(room) && has(c, 'Tapestry'), reading: { name: 'corridor with tapestries', landmark: 'the tapestries' } },
  { fits: (c, room) => isCorridor(room) && has(c, 'Portrait painting', 2), reading: { name: 'corridor of portraits', landmark: 'the portraits' } },
  { fits: (c, room) => isCorridor(room) && (has(c, 'Shield') || has(c, 'Weapon')), reading: { name: 'corridor with shields', landmark: 'the shields on the walls' } },
  { fits: (c, room) => isCorridor(room) && has(c, 'Runner'), reading: { name: 'corridor with the long rug', landmark: 'the long rug' } },
  { fits: (c, room) => isCorridor(room) && (has(c, 'Landscape painting') || has(c, 'Portrait painting')), reading: { name: 'corridor with paintings', landmark: 'the paintings' } },
  { fits: (_, room) => isCorridor(room), reading: { name: 'corridor', landmark: '' } },
  { fits: (_, { kind }) => kind === 'topRoom', reading: { name: 'crown room', landmark: PRIZE } }, // By its great prize: `topRoomOf`.
  { fits: (_, { purpose }) => purpose === 'strongroom', reading: { name: 'vault', landmark: PRIZE } }, // The same.
  // Where whoever is locked up is shut in their own room (docs/UNDERGROUND.md).
  { fits: (_, { purpose }) => purpose === 'nursery', reading: { name: 'nursery', landmark: 'the locked door with a hatch in it' } },
  { fits: (_, { purpose }) => purpose === 'own room', reading: { name: 'little bedchamber', landmark: 'the shelf of locks' } },
  // A jail is one by its cells, whether or not its table found a place.
  { fits: (c, { purpose }) => purpose === 'dungeon' || has(c, 'Gaoler table') || has(c, 'Key board'), reading: { name: 'dungeon', landmark: 'the barred cells' } },
  { fits: (c, { purpose }) => purpose === 'dungeon cell' || has(c, 'Cell bench') || has(c, 'Wall chain'), reading: { name: 'dungeon cell', landmark: 'the plank bed on chains' } },
  { fits: (_, { purpose }) => purpose === 'bell tower', reading: { name: 'bell tower', landmark: 'the bells overhead', take: { kind: 'Telescope', from: ['Desk', 'Reading table'], on: 'the desk' } } },
  { fits: (_, { purpose }) => purpose === 'mill', reading: { name: 'mill', landmark: 'the millstones', take: { kind: 'Silver ewer', from: ['Chest', 'Console table'], on: 'the chest' } } },
  { fits: (c) => has(c, 'Altar'), reading: { name: 'chapel', landmark: 'the altar', take: { kind: 'Jewelled hat', from: ['Altar'], on: 'the altar' } } },
  { fits: (c) => has(c, 'Kitchen hearth'), reading: { name: 'kitchen', landmark: 'the big hearth', take: { kind: 'Silver ewer', from: ['Work table'], on: 'the work table' } } },
  { fits: (c) => has(c, 'Stalls'), reading: { name: 'stables', landmark: 'the stalls and the straw' } },
  { fits: (c) => has(c, 'Bath'), reading: { name: 'bath room', landmark: 'the bath', take: { kind: 'Scent bottle', from: ['Console table', 'Vanity', 'Chest'], on: 'the console table' } } },
  { fits: (c, { kind }) => kind === 'greatHall' || has(c, 'Trestle table'), reading: { name: 'great hall', landmark: 'the long tables', take: { kind: 'Silver dog bowl', from: ['Trestle table'], on: 'the long table' } } },
  { fits: (c) => has(c, 'Tall bookcase', 3), reading: { name: 'library', landmark: 'the tall bookcases', take: { kind: 'Jewelled book', from: ['Reading table', 'Desk'], on: 'the reading table' } } },
  { fits: (c) => has(c, 'Four-poster bed'), reading: { name: 'best bedchamber', landmark: 'the four-poster bed', take: { kind: 'Jewel box', or: 'Music box', from: ['Vanity', 'Chest', 'Desk'], on: 'the vanity' } } },
  { fits: (c) => has(c, 'Canopy bed'), reading: { name: 'canopied bedchamber', landmark: 'the canopy bed' } },
  { fits: (c) => has(c, 'Weapon rack', 2), reading: { name: 'guard room', landmark: 'the weapon racks' } },
  { fits: (c) => has(c, 'Chess table', 2), reading: { name: 'games room', landmark: 'the chess tables', take: { kind: 'Marble king', from: ['Chess table'], on: 'the chess table' } } },
  { fits: (c) => has(c, 'Portrait painting', 5), reading: { name: 'portrait gallery', landmark: 'the rows of portraits' } },
  { fits: (c) => has(c, 'Desk') && has(c, 'Bookshelf'), reading: { name: 'study', landmark: 'the desk', take: { kind: 'Telescope', from: ['Desk'], on: 'the desk' } } },
  { fits: (c) => has(c, 'Straw bed', 2), reading: { name: 'bedchamber with straw beds', landmark: 'the straw beds' } },
  { fits: (c, { kind }) => kind === 'crypt' && has(c, 'Tomb'), reading: { name: 'crypt', landmark: 'the tombs' } },
  { fits: (c, { kind }) => kind === 'cellar' && (has(c, 'Barrels') || has(c, 'Crates')), reading: { name: 'cellar', landmark: 'the barrels and crates' } },
  { fits: (c) => has(c, 'Churns', 2), reading: { name: 'dairy', landmark: 'the milk churns' } },
  { fits: (c) => has(c, 'Barrels') || has(c, 'Crates'), reading: { name: 'store room', landmark: 'the barrels and crates' } },
];

/** Rooms that are named by their kind alone. */
const BY_KIND: Partial<Record<Room['kind'], Reading>> = {
  gateHall: { name: 'gate hall', landmark: 'the armour by the gate' },
  courtyard: { name: 'court', landmark: 'the open sky' },
  cloister: { name: 'cloister', landmark: 'the garden through the arches', take: { kind: 'Jewelled book', from: ['Desk', 'Reading table', 'Console table'], on: 'the desk' } },
  wallWalk: { name: 'walk along the wall', landmark: 'the battlements' },
  bridge: { name: 'bridge', landmark: 'the drop on either side' },
  stairTower: { name: 'spiral stair', landmark: 'the turning steps' },
  straightStair: { name: 'stair', landmark: 'the steps' },
  stairwell: { name: 'open stairwell', landmark: 'the flights round the open middle' },
};
/** The gate hall of a house that has no armour to stand there: the gate itself. */
const PLAIN_GATE_HALL: Reading = { name: 'gate hall', landmark: 'the great gate' };
/** The stairwell of a lift, at whose head stands the star clock that drives it (src/castle/machines/clockTrain.ts): told by that. */
const CLOCK_STAIRWELL: Reading = { name: 'open stairwell', landmark: 'the star clock' };

/** The lift's stairwell, if the castle has the clock that drives it. */
function clockStairwell({ storeys, machines }: Pick<DressedCastle, 'storeys' | 'machines'>): string | undefined {
  const place = trainIn(machines) && liftPlaceOf(storeys.plan);
  const shaft = place && storeys.at(place.well.from, place.shaft);
  return isRoom(shaft) ? shaft.id : undefined;
}

/** What a thing to take stands on in each sort of room that has one, by the room's name. */
export const TABLES_IN: Readonly<Record<string, readonly FurnishingKind[]>> = Object.fromEntries([...READINGS.map(({ reading }) => reading), ...Object.values(BY_KIND)].flatMap(({ name, take }) => (take ? [[name, take.from]] : [])));
/** What to look for in a room with no name of its own, what is seen best from its door first. */
const SIGHTS: readonly [FurnishingKind, string][] = [
  ['Boot rack', 'an empty boot rack'],
  ['Chained book', 'a book on a chain'], ['Spinning wheel', 'a spinning wheel'], ['Straw bed', 'a straw bed'],
  ['Single bed', 'a bed'], ['Truckle bed', 'a low bed'], ['Day bed', 'a couch'], ['Tall bookcase', 'a tall bookcase'], ['Bookcase and ladder', 'a bookcase and its ladder'],
  ['Globe', 'a globe'], ['Chess table', 'a chess table'], ['Card table', 'a card table'], ['Tapestry', 'a tapestry'], ['Suit of armour', 'a suit of armour'], ['Weapon rack', 'a weapon rack'],
  ['Trophy', 'a trophy of arms'], ['Shield', 'a shield on the wall'], ['Crossed weapons', 'crossed weapons on the wall'], ['Banner', 'a banner'], ['Wardrobe', 'a wardrobe'], ['Dresser', 'a dresser'],
  ['Desk', 'a desk'], ['Reading table', 'a reading table'], ['Lectern', 'a lectern'], ['Folding screen', 'a folding screen'], ['Vanity', 'a dressing table'], ['Washstand', 'a washstand'],
  ['Bottle rack', 'a bottle rack'], ['Sacks', 'sacks'], ['Firewood', 'firewood'], ['Ropes', 'coils of rope'], ['Large rug', 'a large rug'], ['Runner', 'a long rug'], ['Chest', 'a chest'],
  ['Console table', 'a side table'], ['Churns', 'milk churns'], ['Plain table', 'a small table'], ['Brooms', 'brooms on the wall'], ['Herbs', 'strings of onions'], ['Cloaks', 'cloaks on pegs'], ['Drawings', 'a child’s drawings'], ['Bench', 'a bench'],
];
/**
 * In a grand castle (#213), a room or a corridor of a way is known first by its look (`waysLooks` in `src/castle/waysLooks.ts`): what
 * there are two of or more on its walls, all of a sort.
 */
const LOOK_SIGHTS: readonly [readonly FurnishingKind[], string][] = [
  [['Portrait painting'], "the family's portraits"], [['Trophy', 'Shield', 'Crossed weapons', 'Suit of armour'], 'arms on the walls'],
  [['Banner'], "the house's banners"], [['Tapestry'], 'tapestries'],
];
/** And by its lamps, after its furniture. */
const LIT: readonly [LampKind, string][] = [['Fireplace', 'a fire'], ['Chandelier', 'a chandelier'], ['Floor candelabrum', 'an iron candelabrum'], ['Wall torch', 'a torch']];
/** What a poor house has in a candelabrum's place (`tallowStand` in src/props/candles.ts). */
const TALLOW = 'a stand of candles';

/** Every name and landmark a room can have, every thing it can be known by, and every mark by a way out: what Fox has to have recorded (tools/narrator/). */
export const EVERY_WORD = {
  get rooms(): { name: string; landmark: string }[] {
    return [...READINGS.map(({ reading }) => reading), ...Object.values(BY_KIND), PLAIN_GATE_HALL].flatMap(({ name, landmark }) => (landmark === PRIZE ? GREAT_PRIZES.map((prize) => topRoomOf(prize, name === 'vault')) : [{ name, landmark }]));
  },
  get sights() { return [...[...LOOK_SIGHTS, ...SIGHTS, ...LIT].map(([, words]) => words), ...Object.values(PAINTED), TALLOW, 'a window']; },
  get marks() { return [...Object.values(MARKS), ...Object.values(PAINTED)]; },
  /** Each thing that may be taken, and from what. */
  get takes(): { kind: ThingKind; on: string }[] {
    const on = [...READINGS.map(({ reading }) => reading), ...Object.values(BY_KIND)].flatMap(({ take }) => (take ? take.from.map((piece, i) => (i ? `the ${piece.toLowerCase()}` : take.on)) : []));
    const kinds = Object.keys(LOOT) as ThingKind[];
    return kinds.flatMap((kind) => (isGreatPrize(kind) ? [standOf(kind)] : [...new Set(on)]).map((one) => ({ kind, on: one })));
  },
};

/** What is worth naming on the way. */
const NOT_NOTABLE: ReadonlySet<string> = new Set(['store room', 'cellar', 'corridor']);

const FLOORS = ['ground floor', 'first floor', 'second floor', 'third floor', 'fourth floor', 'fifth floor', 'sixth floor', 'seventh floor', 'eighth floor', 'ninth floor', 'tenth floor', 'eleventh floor'];
export const floorName = (floor: number): string => (floor === 0 ? 'floor below ground' : floor === -1 ? 'second floor below ground' : undefined) ?? FLOORS[floor - 1] ?? `floor ${floor}`;

/** Something to see in a room, to tell a way out by: "the door beside a tapestry". Where it stands, in plan. */
export interface Mark {
  words: string;
  x: number;
  y: number;
  /** For a sign (signs.ts), which is named wherever it is by the way out; and where it hangs itself. */
  isSign?: true;
  at?: { readonly x: number; readonly y: number };
  /** For a sign or a door: the room beyond the way out it hangs by, or in. */
  to?: string;
  /** A picture that takes looking for: three players of three did not find the one a line named. */
  isSmall?: true;
  /** What stands open in a way out: nothing to tell it by from the rest, but what it is called. A way with none is an arch. */
  hangs?: 'door' | 'iron gate';
  /** The doorway that is walled up with loose stones (walledUp.ts). */
  isWalledUp?: true;
  /** A door that leads nowhere, or out by a gate: nothing to tell a way by, but one that players see, and count. */
  isNoWay?: true;
  /** And the floor it is on. */
  floor?: number;
}
const MARKS: Partial<Record<FurnishingKind, string>> = {
  Tapestry: 'a tapestry', 'Suit of armour': 'a suit of armour', Banner: 'a banner', Trophy: 'a trophy of arms', 'Weapon rack': 'a weapon rack', Bookshelf: 'a bookshelf', 'Kitchen hearth': 'the hearth', Lectern: 'a lectern', Altar: 'the altar',
  Brooms: 'the brooms', Herbs: 'the onions', Cloaks: 'the cloaks', Drawings: 'the child’s drawings', 'Spinning wheel': 'the spinning wheel', Churns: 'the milk churns', 'Chained book': 'the book on a chain',
};

/** What is painted: any two of them are told apart at a glance, where "a painting" is any of a dozen. */
const PAINTED: Record<PaintingSubject, string> = {
  Portrait: 'a portrait', Landscape: 'a landscape', Seascape: 'a picture of the sea', 'Still life': 'a still life', Hunt: 'a picture of a hunt',
  Battle: 'a picture of a battle', Devotional: 'a holy picture', 'Castle view': 'a picture of a castle',
};

/** The things to see in each room that a way out can be told by, by room, with the heist's signs if it has some. */
export function marksOf(dressed: DressedCastle, signs: readonly Sign[] = []): Map<string, Mark[]> {
  const marks = new Map<string, Mark[]>();
  for (const { props: { models, pieces } } of propsOf(dressed)) {
    for (const piece of pieces) {
      const { kind, painting } = models[piece.model];
      const words = painting ? PAINTED[painting.subject] : MARKS[kind];
      // What can be knocked over may be in pieces by then.
      if (words && !piece.isLoose) marks.set(piece.room, [...marks.get(piece.room) ?? [], { words, x: piece.at[0], y: piece.at[1], floor: Math.floor(piece.at[2] / 2 + 0.01) + 1, ...(painting && painting.size !== 'Great canvas' && { isSmall: true as const }) }]);
    }
  }
  const { plan, storeys } = dressed;
  const noWay = (floor: number, cell: string, [x, y]: readonly [number, number]) => {
    const room = storeys.at(floor, cell);
    if (isRoom(room)) marks.set(room.id, [...marks.get(room.id) ?? [], { words: '', x, y, isNoWay: true, floor }]);
  };
  for (const { floor, cell, side } of dressed.doors.blind.values()) {
    const { from, to } = storeys.cells.get(cell)!.sides[side];
    noWay(floor, cell, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]);
  }
  if (storeys.plan.walledUp) {
    const { floor, between, edge: [p, q] } = storeys.plan.walledUp;
    const [a, b] = between.map((cell) => storeys.at(floor, cell));
    if (isRoom(a) && isRoom(b)) for (const [room, to] of [[a.id, b.id], [b.id, a.id]]) marks.set(room, [...marks.get(room) ?? [], { words: '', x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, isWalledUp: true, to, floor }]);
  }
  for (const { floor, at: [x, y], kind } of dressed.doors.hung) {
    const opening = storeys.plan.openings.find(({ floor: own, edge: [p, q] }) => own === floor && Math.hypot((p[0] + q[0]) / 2 - x, (p[1] + q[1]) / 2 - y) < 0.01);
    const [a, b] = (opening?.between ?? []).map((cell) => storeys.at(floor, cell));
    if (isRoom(a) && isRoom(b)) for (const [room, to] of [[a.id, b.id], [b.id, a.id]]) marks.set(room, [...marks.get(room) ?? [], { words: '', x, y, hangs: kind, to, floor }]);
  }
  for (const { floor, cell, edge: [p, q] } of plan.gates) noWay(floor, cell, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
  for (const { room, floor, to, colour, door, at } of signs) marks.set(room, [...marks.get(room) ?? [], { words: `the ${colour} shield`, ...door, isSign: true, at: { x: at.x, y: -at.z }, to, floor }]);
  return marks;
}

/** So far from the floor before a table to the middle of whatever else stands there, and one can get to it. */
const CLEAR = 0.6;

/** Every bare place on top of a piece of furniture where a thing can stand, by room, in the drawing's coordinates, with the turn a thing there is given. */
export function standingPlaces(dressed: DressedCastle): Map<string, { at: { x: number; y: number; z: number }; turn: number }[]> {
  const places = new Map<string, { at: { x: number; y: number; z: number }; turn: number }[]>();
  for (const { props: { models, pieces } } of propsOf(dressed)) {
    for (const piece of pieces) {
      if (piece.isLoose) continue;
      const at = placeOn({ piece, model: models[piece.model] });
      if (at) places.set(piece.room, [...places.get(piece.room) ?? [], { at, turn: piece.facing + Math.PI / 2 }]);
    }
  }
  return places;
}

/** Every room of the castle, named, by its id. */
export function nameRooms(dressed: DressedCastle): Map<string, NamedRoom> {
  const { plan } = dressed.storeys;
  const pieces = new Map<string, { piece: Furnishing; model: Model }[]>();
  for (const { props: { models, pieces: own } } of propsOf(dressed)) {
    // The house's arms over every doorway of a grand castle's ways tell no room from another.
    // Nor does what is under a dust sheet, of which nobody can tell what it is; but a long table is one all the same.
    for (const piece of own) if (!piece.isLoose && !models[piece.model].isOverDoorway && (!models[piece.model].isPutUp || models[piece.model].kind === 'Trestle table')) pieces.set(piece.room, [...pieces.get(piece.room) ?? [], { piece, model: models[piece.model] }]);
  }

  const isGrand = plan.recipe.roomSizes === 'grand';
  /** A room with no name of its own, by what there is to see in it. One with nothing at all, and no light, is dark. */
  const sightsOf = (room: Room, bare: string): NamedRoom['sights'] => {
    const own = pieces.get(room.id) ?? [];
    const lamps = dressed.lamps.filter((lamp) => lamp.room === room.id);
    const windows = dressed.windows.filter((window) => window.room === room.id);
    const looks = isGrand ? LOOK_SIGHTS.map(([kinds, words]) => ({ words, at: own.filter(({ model }) => kinds.includes(model.kind)).map(({ piece: { at: [x, y] } }) => ({ x, y })) })).filter(({ at }) => at.length >= 2) : [];
    const seen = [
      ...looks.slice(0, 1),
      ...SIGHTS.map(([kind, words]) => ({ words, at: own.filter(({ model }) => model.kind === kind).map(({ piece: { at: [x, y] } }) => ({ x, y })) })),
      ...Object.entries(PAINTED).map(([subject, words]) => ({ words, at: own.filter(({ model }) => model.painting?.subject === subject).map(({ piece: { at: [x, y] } }) => ({ x, y })) })),
      ...LIT.map(([kind, words]) => ({ words: kind === 'Floor candelabrum' && plan.recipe.means === 'poor' ? TALLOW : words, at: lamps.filter((lamp) => lamp.kind === kind).map(({ at: [x, y] }) => ({ x, y })) })),
      { words: 'a window', at: windows.map(({ cell, side }) => { const { from, to } = dressed.storeys.cells.get(cell)!.sides[side]; return { x: (from[0] + to[0]) / 2, y: (from[1] + to[1]) / 2 }; }) },
    ].filter(({ at }) => at.length);
    return seen.length ? seen.map(({ words, at }) => ({ words: `a ${bare} with ${words}`, at, ...((words === 'a torch' || words === 'a window') && { isCommon: true as const }) })) : [{ words: `a dark ${bare}`, at: [] }];
  };

  // What the heist asked for in each room: any sort of thing on the desk of a bell tower or a cloister, on a mill's chest and in the best bedchamber, and elsewhere the room's own sort.
  const asked = new Map((plan.critical?.stops ?? []).flatMap((stop) => {
    const { purpose, thing, sort = thing } = stop.asked as HeistStop;
    return stop.given && thing ? [[stop.room, { thing, sort, isAny: purpose === 'bell tower' || purpose === 'cloister' || purpose === 'mill' || purpose === 'best bedchamber' }] as const] : [];
  }));
  const prize = prizeOf(plan);
  const prizeRoom = prizeRoomOf(plan);

  const clockRoom = clockStairwell(dressed);
  const kitchens = new Set((plan.critical?.places ?? []).flatMap((one) => (one.given && one.asked.is === 'great kitchen' ? one.rooms : [])));
  /** Whether any stands there, loose or not. */
  const hasArmour = (id: string) => dressed.furnishings.pieces.some(({ room, model }) => room === id && dressed.furnishings.models[model].kind === 'Suit of armour');
  const read = plan.rooms.map((room) => {
    const own = pieces.get(room.id) ?? [];
    const counts = new Map<FurnishingKind, number>();
    for (const { model: { kind } } of own) counts.set(kind, (counts.get(kind) ?? 0) + 1);
    const found = room.id === clockRoom ? CLOCK_STAIRWELL : ((!room.openToSky || room.kind === 'topRoom' ? READINGS.find(({ fits }) => fits(counts, room))?.reading : undefined) ?? BY_KIND[room.kind]);
    // A bare corridor has nothing to tell it by.
    const reading = found === BY_KIND.gateHall && plan.recipe.means !== 'any' && !hasArmour(room.id) ? PLAIN_GATE_HALL : found?.landmark === PRIZE ? (room.id === prizeRoom ? topRoomOf(prize, room.purpose === 'strongroom') as Reading : undefined) : found?.landmark ? found : undefined;
    let source: Source | undefined;
    let spare: NamedRoom['spare'];
    if (room.id === prizeRoom) {
      const [x, y, z] = dressed.crown;
      source = { kind: prize, on: dressed.crown[3] ? 'its hook' : standOf(prize), at: { x, y: z + prizeUp(dressed.crown), z: -y } };
    } else if (reading?.take) {
      const { from, on } = reading.take;
      const wanted = asked.get(room.id);
      const kind = wanted && (wanted.isAny || wanted.sort === reading.take.kind) ? wanted.thing : reading.take.kind;
      // The likeliest kind of piece first, and one of it with somewhere to stand.
      const pieces = (one: FurnishingKind) => own.filter(({ model }) => model.kind === one);
      // Of several tables the first, unless something stands right before it: then the one with the most floor there.
      const clear = ({ piece: { at: [x, y], facing }, model }: (typeof own)[number]) => {
        const far = (model.furniture?.depth ?? 0) + 0.35;
        const [px, py] = [x + Math.cos(facing) * far, y + Math.sin(facing) * far];
        return Math.min(...own.filter(({ piece }) => piece.at[0] !== x || piece.at[1] !== y).map(({ piece: { at } }) => Math.hypot(at[0] - px, at[1] - py)));
      };
      const [found, ...others] = from.flatMap((one) => pieces(one).sort((a, b) => Math.min(CLEAR, clear(b)) - Math.min(CLEAR, clear(a)))).flatMap((piece) => { const at = placeOn(piece); return at ? [{ at, kind: piece.model.kind, facing: piece.piece.facing }] : []; });
      const lies = (one: typeof found) => ({ on: one.kind === from[0] ? on : `the ${one.kind.toLowerCase()}`, at: one.at, turn: one.facing + Math.PI / 2 });
      if (found) source = { kind, ...lies(found) };
      if (kitchens.has(room.id)) spare = others.map(lies);
    }
    return { room, reading, source, spare };
  });

  // A name used twice is told apart by its floor; still twice, it is "a" one.
  const count = (names: string[]) => names.reduce((map, name) => map.set(name, (map.get(name) ?? 0) + 1), new Map<string, number>());
  const plain = count(read.flatMap(({ reading }) => (reading ? [reading.name] : [])));
  const withFloor = (name: string, floor: number) => (plain.get(name)! > 1 ? `${name} on the ${floorName(floor)}` : name);
  const full = count(read.flatMap(({ room, reading }) => (reading ? [withFloor(reading.name, room.floor)] : [])));

  return new Map(read.map(({ room, reading, source, spare }) => {
    const name = reading ? withFloor(reading.name, room.floor) : room.kind === 'corridor' ? 'corridor' : 'room';
    return [room.id, {
      room: room.id, floor: room.floor, kind: room.kind, name, isOnly: reading !== undefined && full.get(name) === 1,
      short: reading?.name ?? name, isOnlyShort: reading !== undefined && plain.get(reading.name) === 1,
      landmark: reading?.landmark, isNotable: reading !== undefined && !NOT_NOTABLE.has(reading.name),
      sights: reading ? [] : sightsOf(room, name), ...(source ? { source } : {}), ...(spare?.length ? { spare } : {}),
    }];
  }));
}

/** Rooms that are only ways between others are passed, never gone to. */
export const ONLY_WAYS: ReadonlySet<NamedRoom['kind']> = new Set(['corridor', 'stairTower', 'straightStair', 'stairwell', 'courtyard', 'wallWalk', 'bridge', 'gateHall']);
/**
 * Whether a place by a wall is clear of everything the castle has put there: furniture, what hangs on the walls, the
 * leaves of its doors where they stand open against them, and low windows. With the castle's stone (`level`) and the way the wall faces, of a
 * pier's side too, which stands out before a wall and had a key inside it. For a link's key to hang where it can be seen (links.ts).
 */
export function clearOf(dressed: DressedCastle, level?: { cast?: Level['cast'] | undefined }): (x: number, y: number, height: number, isUnderWindow?: boolean, facing?: readonly [number, number]) => boolean {
  const all = propsOf(dressed).flatMap(({ props: { models, pieces } }) => pieces.map(({ at, model }) => {
    const { kind, width, furniture } = models[model];
    // A door's leaf turns on its hinge, and lies along the wall as far as it is wide.
    return { at, reach: (kind === 'Door leaf' || kind === 'Iron gate leaf' ? width : Math.max(width, furniture?.depth ?? 0) / 2) + 0.25 };
  }));
  // And a window, whose foot comes down to where a key would hang: up to 0.8 over the floor.
  const windows = dressed.windows.map(({ cell, side, width, foot, top }) => {
    const { from, to } = dressed.storeys.cells.get(cell)!.sides[side];
    return { x: (from[0] + to[0]) / 2, y: (from[1] + to[1]) / 2, reach: width / 2 + 0.25, foot, top };
  });
  /** From before it, the wall is seen where the board and the key on it would be: 26 cm across, and down to the foot of the board. */
  const isSeen = (x: number, y: number, height: number, [fx, fy]: readonly [number, number]) => !level?.cast || [-1, 0, 1].every((side) => [0.62, 0.38].every((up) => {
    const [ex, ey] = [x + fx * 0.3 - fy * side * 0.07, y + fy * 0.3 + fx * side * 0.07];
    // To a hair before the key, whose place is 0.2 behind this one.
    return level.cast!(ex, height + up, -ey, -fx, 0, fy, 0.5 - 0.01) === undefined;
  }));
  // Under a window may be asked for, where nothing else is clear.
  return (x, y, height, isUnderWindow = false, facing) => (!facing || isSeen(x, y, height, facing)) && !all.some(({ at: [px, py, pz], reach }) => Math.abs(pz - height) < 1 && Math.hypot(px - x, py - y) < reach)
    && (isUnderWindow || !windows.some((one) => one.foot < height + 0.8 && one.top > height && Math.hypot(one.x - x, one.y - y) < one.reach));
}

/** "the kitchen", or "a guard room". Passed on the way, without its floor: "a court". */
export const called = ({ name, isOnly, short, isOnlyShort }: NamedRoom, isPassed = false): string =>
  (isPassed ? `${isOnlyShort ? 'the' : oneOf(short)} ${short}` : `${isOnly ? 'the' : oneOf(name)} ${name}`);

/**
 * A room and the floor it is on, for the line under the way: the same all the way there. Told by how many floors from here, it was
 * *one floor up* and then *one floor down* wherever a way goes past a floor and comes back to it (#414).
 */
export function whereIs(named: NamedRoom, floor: number): string {
  const words = called(named);
  return / floor\b/.test(words) ? words : `${words}, on the ${floorName(floor)}`;
}
const oneOf = (name: string) => (/^[aeiou]/.test(name) ? 'an' : 'a');
