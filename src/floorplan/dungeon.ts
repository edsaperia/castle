// The dungeon of a castle that is built round a heist (docs/UNDERGROUND.md): a cellar that is the gaoler's, with one to
// three small cells dug in the earth beside it, each shut off by bars. Where a cell lies against another room down there,
// its wall can be broken through from that side. A castle with no room below the ground has a cell high up instead, in the
// corner of a chamber. It is put on a plan that is finished and dug, and moves nothing of it.
// And one who is at home there has no dungeon at all: the corner of a chamber upstairs is their own small bedchamber, and
// the rest of it the room before its door.
import { planCellsOf, type PlanCell } from '../architecture/planCells';
import type { Point } from '../grid/grid';
import { createRng } from '../rng';
import { findWayUnder } from './wayUnder';
import type { Dungeon, FloorPlan, Room, RoomKind } from './floorPlan';

const MOST_CELLS = 3;
/** The gaoler's room, from the ones there are. */
const GAOLERS: readonly RoomKind[] = ['cellar', 'storeRoom'];
/** A chamber up a tower keeps so many cells for the gaoler, and is no larger. */
const LEFT = 2;
const LARGEST = 8;
const LOWEST_UP = 3;
/** Bedchambers begin on the first floor up. */
const LOWEST_BED = 2;
/** The least that an edge has to be for a way through it. */
const WIDE = 0.99;
/** What makes one worth more than another. A long side shows more of a cell, and has fixed bars beside its door. */
const WORTH = { cell: 2, longSide: 1, breach: 4, fromPassage: 6, wayUnder: 8, wall: 3, chance: 1, window: 3, near: 1, space: 4, square: 12, door: 3 };
/** The gaoler keeps so many long walls, for a table, the keys and a lamp. */
const WALLS = 3;

interface Beside { id: string; edge: [Point, Point]; length: number }

/** `isOwnRoom` for a captive who lives there. Where no chamber can be parted so, it is a dungeon after all. */
export function withDungeon(plan: FloorPlan, isOwnRoom = false): FloorPlan {
  const own = isOwnRoom ? ownRoom(plan) : undefined;
  if (own) return own;
  return below(plan) ?? upATower(plan) ?? plan;
}

const besideOf = ({ sides }: PlanCell): Beside[] => sides.flatMap(({ beyond, from, to, length }) => (beyond !== undefined && length > WIDE ? [{ id: beyond, edge: [from, to] as [Point, Point], length }] : []));
/** Which cell of which room is where on a floor. */
const ownersOn = (plan: FloorPlan, floor: number) => new Map(plan.rooms.filter((room) => floor >= room.floor && floor < room.floor + room.floorsHigh).flatMap((room) => room.cells.map((cell) => [cell, room] as const)));

function below(plan: FloorPlan): FloorPlan | undefined {
  if (!plan.underground || plan.underground.lowest > 0) return undefined;
  const cells = planCellsOf(plan.floors[0].cuts);
  const rng = createRng(plan.seed * 4591 + 23);
  const ground = ownersOn(plan, 1);
  const sunken = new Set(plan.underground.sunkenHalls.flatMap(({ room }) => plan.rooms.find(({ id }) => id === room)!.cells));
  const { angle, halfWidth } = plan.channel ?? { angle: 0, halfWidth: -Infinity };
  /** In a river or a gorge, or on its bank. */
  const isWet = (id: string) => [id, ...besideOf(cells.get(id)!).map((one) => one.id)].some((one) => { const [x, y] = cells.get(one)!.centre; return Math.abs(y * Math.cos(angle) - x * Math.sin(angle)) < halfWidth; });

  const isWay = (floor: number, one: string, other: string | undefined) => plan.openings.some((way) => way.floor === floor && way.between.includes(one) && way.between.includes(other ?? ''));
  const passage = plan.underground.wayUnder?.room;
  const found: { plan: FloorPlan; worth: number }[] = [];
  for (const room of plan.rooms) {
    if (!GAOLERS.includes(room.kind)) continue;
    const { floor } = room;
    const owners = ownersOn(plan, floor);
    const isEarth = (id: string) => ground.has(id) && !owners.has(id) && !(floor === 0 && sunken.has(id)) && !isWet(id);
    /** Another room against a cell that is still earth, the secret passage's cellar before any other: whoever is in there can break through to it. */
    const breachOf = (cell: string) => besideOf(cells.get(cell)!).flatMap(({ id, edge }) => { const other = owners.get(id); return other && other !== room && other.kind !== 'straightStair' ? [{ room: other.id, from: id, cell, edge }] : []; }).sort((a, b) => Number(b.room === passage) - Number(a.room === passage))[0];
    const sites = room.cells.flatMap((from) => besideOf(cells.get(from)!).filter(({ id }) => isEarth(id)).map(({ id, edge, length }) => {
      const breach = breachOf(id);
      return { from, cell: id, edge, breach, by: (length > 1.5 ? WORTH.longSide : 0) + (breach ? WORTH.breach : 0) + (breach && breach.room === passage ? WORTH.fromPassage : 0) + rng() * WORTH.chance };
    })).sort((a, b) => b.by - a.by);
    const own = new Set(room.cells);
    /** The cells of the room whose long walls those are that stay plain. */
    const wallsLeft = (cut: ReadonlySet<string>) => room.cells.flatMap((from) => cells.get(from)!.sides.filter(({ beyond, length }) => length > 1.5 && !(beyond && own.has(beyond)) && !cut.has(`${from} ${beyond}`) && !isWay(floor, from, beyond))).length;
    const chosen: typeof sites = [];
    const cut = new Set<string>();
    for (const site of sites) {
      if (chosen.length === MOST_CELLS || chosen.some(({ cell }) => cell === site.cell)) continue;
      const key = `${site.from} ${site.cell}`;
      if (chosen.length > 0 && wallsLeft(new Set([...cut, key])) < WALLS) continue;
      cut.add(key);
      chosen.push(site);
    }
    if (chosen.length === 0) continue;
    // The loose wall in the very room that the secret passage comes up in, if one of them can be had.
    const walls = chosen.flatMap(({ breach }) => (breach ? [breach] : []));
    let dug = made(plan, room, room.cells, chosen, walls[0] ?? null);
    let wayUnder = findWayUnder(dug);
    for (const breach of walls) {
      const own = floor === 0 ? findWayUnder(dug, breach.room) : null;
      if (!own) continue;
      dug = made(plan, room, room.cells, chosen, breach);
      wayUnder = own;
      break;
    }
    const worth = chosen.length * WORTH.cell + rng() * WORTH.chance + (dug.dungeon!.breach ? WORTH.breach * 2 : 0) + (dug.dungeon!.breach && dug.dungeon!.breach.room === wayUnder?.room ? WORTH.fromPassage : 0) + (wayUnder ? WORTH.wayUnder : 0) + Math.min(WALLS, wallsLeft(cut)) * WORTH.wall;
    found.push({ plan: { ...dug, underground: { ...dug.underground!, wayUnder } }, worth });
  }
  return found.sort((a, b) => b.worth - a.worth)[0]?.plan;
}

/** The corner of a chamber of the castle's own, as high as there is one, that nothing goes through. */
function upATower(plan: FloorPlan): FloorPlan | undefined {
  const rng = createRng(plan.seed * 4591 + 29);
  const found = cornersFrom(plan, LOWEST_UP).map((one) => ({ ...one, by: one.room.floor * 10 + (one.isLong ? WORTH.longSide : 0) + rng() })).sort((a, b) => b.by - a.by)[0];
  return found && made(plan, found.room, found.left, [found.site], null);
}

/** The same, for whoever lives there: with a window, as few rooms from the gate as can be, and space before its door, in a chamber that is on the way to few others. */
function ownRoom(plan: FloorPlan): FloorPlan | undefined {
  const rng = createRng(plan.seed * 4591 + 31);
  const cells = planCellsOf(plan.floors[0].cuts);
  const reached = withoutTheCrown(plan);
  const found = cornersFrom(plan, LOWEST_BED).map((one) => {
    const owners = ownersOn(plan, one.room.floor);
    const hasWindow = cells.get(one.site.cell)!.sides.some(({ beyond, length }) => length > WIDE && (beyond === undefined || !owners.has(beyond)));
        const doors = plan.openings.filter(({ floor, kind, between }) => floor === one.room.floor && kind !== 'open' && between.some((cell) => one.room.cells.includes(cell))).length;
    // A bed stands in a square cell or an octagon, and in no other.
    const isSquare = ['tiltedSquare', 'octagon'].includes(cells.get(one.site.cell)!.cell.shape);
    return { ...one, by: (isSquare ? WORTH.square : 0) - (cells.get(one.site.cell)!.cell.shape === 'octagon' ? WORTH.space : 0) + (hasWindow ? WORTH.window : 0) + (one.isLong ? WORTH.longSide : 0) + Math.min(2, one.left.length - LEFT) * WORTH.space - WORTH.door * doors - WORTH.near * reached.get(one.room.id)! + rng() * WORTH.chance };
  }).sort((a, b) => b.by - a.by)[0];
  if (!found) return undefined;
  const own = made(plan, found.room, found.left, [found.site], null);
  const rooms = own.rooms.map((room): Room => (room.purpose === 'dungeon' ? { ...room, purpose: 'nursery' } : room.purpose === 'dungeon cell' ? { ...room, purpose: 'own room' } : room));
  return { ...own, rooms, dungeon: { ...own.dungeon!, isOwnRoom: true } };
}

/** Each corner of a chamber on some floor or above it that nothing goes through, and that leaves the rest of it in one piece. */
function cornersFrom(plan: FloorPlan, lowest: number) {
  const cells = planCellsOf(plan.floors[0].cuts);
  const listed = new Set([...plan.arches, ...(plan.channel?.bridges ?? [])].flatMap(({ rooms }) => rooms));
  const reached = withoutTheCrown(plan);
  const rooms = plan.rooms.filter(({ id, kind, floor, floorsHigh, cells: own, place, connection, purpose }) => reached.has(id) && kind === 'chamber' && floor >= lowest && floorsHigh === 1 && own.length > LEFT && own.length <= LARGEST && !place && !connection && !purpose && !listed.has(id));
  return rooms.flatMap((room) => {
    const own = new Set(room.cells);
    const used = new Set([
      ...plan.openings.filter(({ floor, kind }) => floor === room.floor && kind !== 'open').flatMap(({ between }) => between),
      ...plan.stairs.flatMap(({ bottom, top }) => [bottom, top]).filter(({ floor }) => floor === room.floor).map(({ cell }) => cell),
      ...plan.walkways.flatMap(({ doors }) => doors).filter(({ floor }) => floor === room.floor).flatMap(({ between }) => between),
    ]);
    return room.cells.flatMap((cell) => {
      const left = room.cells.filter((one) => one !== cell);
      if (used.has(cell) || !isJoined(left, cells)) return [];
      return besideOf(cells.get(cell)!).filter(({ id }) => own.has(id)).map(({ id }) => {
        // The bars face the gaoler, as below.
        const { edge, length } = besideOf(cells.get(id)!).find((one) => one.id === cell)!;
        return { room, left, site: { from: id, cell, edge }, isLong: length > 1.5 };
      });
    });
  });
}

/** The rooms that can be come to from the gate without going through the crown's, and after how many others. */
function withoutTheCrown(plan: FloorPlan): ReadonlyMap<string, number> {
  const at = new Map(plan.rooms.flatMap((room) => Array.from({ length: room.floorsHigh }, (_, i) => room.cells.map((cell) => [`${room.floor + i} ${cell}`, room] as const)).flat()));
  const joined = [...plan.openings.map(({ floor, between }) => between.map((cell) => at.get(`${floor} ${cell}`))), ...plan.stairs.map(({ bottom, top }) => [bottom, top].map(({ floor, cell }) => at.get(`${floor} ${cell}`)))];
  const next = new Map<string, string[]>();
  for (const [a, b] of joined) {
    if (!a || !b || a === b || a.kind === 'topRoom' || b.kind === 'topRoom') continue;
    next.set(a.id, [...(next.get(a.id) ?? []), b.id]).set(b.id, [...(next.get(b.id) ?? []), a.id]);
  }
  const seen = new Map(plan.rooms.filter(({ kind }) => kind === 'gateHall').map(({ id }) => [id, 0]));
  for (const [here, after] of seen) for (const there of next.get(here) ?? []) if (!seen.has(there)) seen.set(there, after + 1);
  return seen;
}

function isJoined(own: readonly string[], cells: ReadonlyMap<string, PlanCell>): boolean {
  const within = new Set(own);
  const seen = new Set([own[0]]);
  for (const here of seen) for (const { id } of besideOf(cells.get(here)!)) if (within.has(id)) seen.add(id);
  return seen.size === own.length;
}

function made(plan: FloorPlan, gaoler: Room, own: string[], sites: readonly { from: string; cell: string; edge: [Point, Point] }[], breach: Dungeon['breach']): FloorPlan {
  const cells = sites.map(({ from, cell, edge }, i) => ({ room: `cell-${i + 1}`, cell, from, edge }));
  const taken = new Set(sites.map(({ cell }) => cell));
  const cellRooms = cells.map(({ room, cell }): Room => ({ id: room, kind: gaoler.kind, floor: gaoler.floor, floorsHigh: 1, openToSky: false, cells: [cell], place: null, connection: null, purpose: 'dungeon cell' }));
  return {
    ...plan,
    rooms: [...plan.rooms.map((room): Room => (room.id === gaoler.id ? { ...room, cells: own, purpose: 'dungeon' } : room)), ...cellRooms],
    openings: plan.openings.filter(({ floor, kind, between }) => floor !== gaoler.floor || kind !== 'open' || !between.some((cell) => taken.has(cell))),
    dungeon: { room: gaoler.id, floor: gaoler.floor, cells, breach },
  };
}
