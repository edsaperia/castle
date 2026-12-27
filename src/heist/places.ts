// What each room of a castle is, as a player would know it: by what can be seen in it. A kitchen by its big hearth, a
// chapel by its altar, a library by its tall bookcases. Read from the castle's own furniture, so the words are true.
import type { DressedCastle } from '../castle/dressCastle';
import { STAND } from '../castle/crown';
import { propsOf } from '../castle/features';
import type { Furnishing, FurnishingKind, Model } from '../castle/furnish';
import type { Room } from '../floorplan/floorPlan';
import type { ThingKind } from '../play/carry';

/** Something to be picked up that a room has, on what, and where its foot is in the drawing's coordinates. */
export interface Source { kind: ThingKind; on: string; at: { x: number; y: number; z: number } }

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
  source?: Source;
}

/** What a room's furniture says it is: its name, how to know it, and what can be taken from it, from what. */
interface Reading { name: string; landmark: string; take?: { kind: ThingKind; from: readonly FurnishingKind[]; on: string } }

type Counts = ReadonlyMap<FurnishingKind, number>;
const has = (counts: Counts, kind: FurnishingKind, least = 1) => (counts.get(kind) ?? 0) >= least;

/** The first that fits, in this order: what tells a room apart best comes first. */
const isCorridor = ({ kind }: Room) => kind === 'corridor';
const READINGS: readonly { fits(counts: Counts, room: Room): boolean; reading: Reading }[] = [
  // A corridor, by what hangs in it or lies along it: most have nothing, and are not named.
  { fits: (c, room) => isCorridor(room) && has(c, 'Tapestry'), reading: { name: 'corridor with tapestries', landmark: 'the tapestries' } },
  { fits: (c, room) => isCorridor(room) && has(c, 'Portrait painting', 2), reading: { name: 'corridor of portraits', landmark: 'the portraits' } },
  { fits: (c, room) => isCorridor(room) && (has(c, 'Shield') || has(c, 'Weapon')), reading: { name: 'corridor with shields', landmark: 'the shields on the walls' } },
  { fits: (c, room) => isCorridor(room) && has(c, 'Runner'), reading: { name: 'corridor with the long rug', landmark: 'the long rug' } },
  { fits: (c, room) => isCorridor(room) && (has(c, 'Landscape painting') || has(c, 'Portrait painting')), reading: { name: 'corridor with paintings', landmark: 'the paintings' } },
  { fits: (_, room) => isCorridor(room), reading: { name: 'corridor', landmark: '' } },
  { fits: (_, { kind }) => kind === 'topRoom', reading: { name: 'crown room', landmark: 'the crown on its stand' } },
  { fits: (c) => has(c, 'Altar'), reading: { name: 'chapel', landmark: 'the altar', take: { kind: 'Candlestick', from: ['Altar'], on: 'the altar' } } },
  { fits: (c) => has(c, 'Kitchen hearth'), reading: { name: 'kitchen', landmark: 'the big hearth', take: { kind: 'Goblet', from: ['Work table'], on: 'the work table' } } },
  { fits: (c) => has(c, 'Stalls'), reading: { name: 'stables', landmark: 'the stalls and the straw' } },
  { fits: (c) => has(c, 'Bath'), reading: { name: 'bath room', landmark: 'the bath' } },
  { fits: (c, { kind }) => kind === 'greatHall' || has(c, 'Trestle table'), reading: { name: 'great hall', landmark: 'the long tables', take: { kind: 'Goblet', from: ['Trestle table'], on: 'the long table' } } },
  { fits: (c) => has(c, 'Tall bookcase', 3), reading: { name: 'library', landmark: 'the tall bookcases', take: { kind: 'Book', from: ['Reading table', 'Desk'], on: 'the reading table' } } },
  { fits: (c) => has(c, 'Four-poster bed'), reading: { name: 'best bedchamber', landmark: 'the four-poster bed' } },
  { fits: (c) => has(c, 'Canopy bed'), reading: { name: 'canopied bedchamber', landmark: 'the canopy bed' } },
  { fits: (c) => has(c, 'Weapon rack', 2), reading: { name: 'guard room', landmark: 'the weapon racks' } },
  { fits: (c) => has(c, 'Chess table', 2), reading: { name: 'games room', landmark: 'the chess tables', take: { kind: 'Chess king', from: ['Chess table'], on: 'the chess table' } } },
  { fits: (c) => has(c, 'Portrait painting', 5), reading: { name: 'portrait gallery', landmark: 'the rows of portraits' } },
  { fits: (c) => has(c, 'Desk') && has(c, 'Bookshelf'), reading: { name: 'study', landmark: 'the desk', take: { kind: 'Book', from: ['Desk'], on: 'the desk' } } },
  { fits: (c) => has(c, 'Barrels') || has(c, 'Crates'), reading: { name: 'store room', landmark: 'the barrels and crates' } },
];

/** Rooms that are named by their kind alone. */
const BY_KIND: Partial<Record<Room['kind'], Reading>> = {
  gateHall: { name: 'gate hall', landmark: 'the armour by the gate' },
  courtyard: { name: 'court', landmark: 'the open sky' },
  wallWalk: { name: 'wall-walk', landmark: 'the battlements' },
  bridge: { name: 'bridge', landmark: 'the drop on either side' },
  stairTower: { name: 'spiral stair', landmark: 'the turning steps' },
  straightStair: { name: 'stair', landmark: 'the steps' },
  stairwell: { name: 'open stairwell', landmark: 'the flights round the open middle' },
};
/** What is worth naming on the way. */
const NOT_NOTABLE: ReadonlySet<string> = new Set(['store room', 'corridor']);

const FLOORS = ['ground floor', 'first floor', 'second floor', 'third floor', 'fourth floor', 'fifth floor', 'sixth floor', 'seventh floor', 'eighth floor', 'ninth floor', 'tenth floor', 'eleventh floor'];
export const floorName = (floor: number): string => FLOORS[floor - 1] ?? `floor ${floor}`;

/** Where the top of a piece is, in the drawing's coordinates: the middle of its block, at its height. */
function topOf({ at: [x, y, z], facing, block }: Furnishing): { x: number; y: number; z: number } | undefined {
  if (!block) return undefined;
  const along = (block.from + block.to) / 2;
  const aside = block.aside ?? 0;
  const [px, py] = [x + Math.cos(facing) * along - Math.sin(facing) * aside, y + Math.sin(facing) * along + Math.cos(facing) * aside];
  return { x: px, y: z + block.height, z: -py };
}

/** Something to see in a room, to tell a way out by: "the door beside a tapestry". Where it stands, in plan. */
export interface Mark { words: string; x: number; y: number }
const MARKS: Partial<Record<FurnishingKind, string>> = {
  Tapestry: 'a tapestry', 'Suit of armour': 'a suit of armour', Banner: 'a banner', 'Portrait painting': 'a portrait', 'Landscape painting': 'a painting',
  Trophy: 'a trophy of arms', 'Weapon rack': 'a weapon rack', Bookshelf: 'a bookshelf', 'Kitchen hearth': 'the hearth', Lectern: 'a lectern', Altar: 'the altar',
};

/** The things to see in each room that a way out can be told by, by room. */
export function marksOf(dressed: DressedCastle): Map<string, Mark[]> {
  const marks = new Map<string, Mark[]>();
  for (const { props: { models, pieces } } of propsOf(dressed)) {
    for (const piece of pieces) {
      const words = MARKS[models[piece.model].kind];
      if (words) marks.set(piece.room, [...marks.get(piece.room) ?? [], { words, x: piece.at[0], y: piece.at[1] }]);
    }
  }
  return marks;
}

/** Every room of the castle, named, by its id. */
export function nameRooms(dressed: DressedCastle): Map<string, NamedRoom> {
  const { plan } = dressed.storeys;
  const pieces = new Map<string, { piece: Furnishing; model: Model }[]>();
  for (const { props: { models, pieces: own } } of propsOf(dressed)) {
    for (const piece of own) pieces.set(piece.room, [...pieces.get(piece.room) ?? [], { piece, model: models[piece.model] }]);
  }

  const read = plan.rooms.map((room) => {
    const own = pieces.get(room.id) ?? [];
    const counts = new Map<FurnishingKind, number>();
    for (const { model: { kind } } of own) counts.set(kind, (counts.get(kind) ?? 0) + 1);
    const found = (!room.openToSky || room.kind === 'topRoom' ? READINGS.find(({ fits }) => fits(counts, room))?.reading : undefined) ?? BY_KIND[room.kind];
    // A bare corridor has nothing to tell it by.
    const reading = found?.landmark ? found : undefined;
    let source: Source | undefined;
    if (room.kind === 'topRoom') {
      const [x, y, z] = dressed.crown;
      source = { kind: 'Crown', on: 'its stand', at: { x, y: z + STAND.height, z: -y } };
    } else if (reading?.take) {
      const { kind, from, on } = reading.take;
      const piece = own.find(({ model }) => from.includes(model.kind));
      const at = piece && topOf(piece.piece);
      if (at) source = { kind, on, at };
    }
    return { room, reading, source };
  });

  // A name used twice is told apart by its floor; still twice, it is "a" one.
  const count = (names: string[]) => names.reduce((map, name) => map.set(name, (map.get(name) ?? 0) + 1), new Map<string, number>());
  const plain = count(read.flatMap(({ reading }) => (reading ? [reading.name] : [])));
  const withFloor = (name: string, floor: number) => (plain.get(name)! > 1 ? `${name} on the ${floorName(floor)}` : name);
  const full = count(read.flatMap(({ room, reading }) => (reading ? [withFloor(reading.name, room.floor)] : [])));

  return new Map(read.map(({ room, reading, source }) => {
    const name = reading ? withFloor(reading.name, room.floor) : room.kind === 'corridor' ? 'corridor' : 'room';
    return [room.id, {
      room: room.id, floor: room.floor, kind: room.kind, name, isOnly: reading !== undefined && full.get(name) === 1,
      short: reading?.name ?? name, isOnlyShort: reading !== undefined && plain.get(reading.name) === 1,
      landmark: reading?.landmark, isNotable: reading !== undefined && !NOT_NOTABLE.has(reading.name), ...(source ? { source } : {}),
    }];
  }));
}

/** "the kitchen", or "a guard room". Passed on the way, without its floor: "a court". */
export const called = ({ name, isOnly, short, isOnlyShort }: NamedRoom, isPassed = false): string =>
  (isPassed ? `${isOnlyShort ? 'the' : 'a'} ${short}` : `${isOnly ? 'the' : 'a'} ${name}`);
