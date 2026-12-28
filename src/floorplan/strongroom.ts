// The strongroom of a castle that has one (#407; what a player reads is *vault*): a small room on its lowest floor with one
// way in, which is a great door that opens only when something else in the castle does (`src/castle/strongroom.ts`). It is
// chosen among the rooms of a plan that is finished and dug, and moves nothing of it.
import type { Point } from '../grid/grid';
import { planCellsOf } from '../architecture/planCells';
import { createRng } from '../rng';
import { isVaultInHeists } from '../recipe/recipe';
import type { FloorPlan, Opening, Room, RoomKind } from './floorPlan';

export interface Strongroom {
  room: string;
  floor: number;
  /** The room that its door is seen from, and is come to by. */
  before: string;
  /** Its only doorway: its own cell there, the other room's, and the edge between them. */
  between: [string, string];
  edge: [Point, Point];
}

/** The strongroom that the castle's great prize is in, on its stand, where its heist ends there. */
export const prizeVaultOf = ({ recipe, strongroom }: Pick<FloorPlan, 'recipe' | 'strongroom'>): Strongroom | undefined => (isVaultInHeists(recipe.strongroom) ? strongroom : undefined);
/** The room that the great prize is in: that one, or its top room. */
export const prizeRoomOf = (plan: Pick<FloorPlan, 'recipe' | 'rooms' | 'strongroom'>): string | undefined => prizeVaultOf(plan)?.room ?? plan.rooms.find(({ kind }) => kind === 'topRoom')?.id;

const KINDS: ReadonlySet<RoomKind> = new Set(['chamber', 'storeRoom', 'cellar']);
/** Its door is met by whoever walks by: not in the open, nor where nobody stops. */
const NOT_BEFORE: ReadonlySet<RoomKind> = new Set(['courtyard', 'cloister', 'stairTower', 'straightStair', 'bridge', 'wallWalk', 'topRoom']);
/** Of so many cells: a stand, and chests round it. */
const [SMALLEST, LARGEST] = [2, 6];
const HIGHEST = 2;
/** What makes one worth more: each floor lower, that its door is where somebody walks, that it is a wide one, each cell less than the largest, each outside wall less, and to be near the stairwell with the clock that opens it, by the unit. */
const WORTH = { lower: 12, walkedBy: 8, wide: 7, cell: 1, wall: 0.7, near: 0.35, chance: 1 };

export function withStrongroom(plan: FloorPlan): FloorPlan {
  // Bearbridge's lies behind the mill's water, and is dug with it (`digWetCellar`).
  const own = plan.recipe.strongroom === 'none' || plan.recipe.strongroom === 'mill' ? undefined : findStrongroom(plan);
  return own ? { ...plan, rooms: plan.rooms.map((room): Room => (room.id === own.room ? { ...room, purpose: 'strongroom' } : room)), strongroom: own } : plan;
}

export function findStrongroom(plan: FloorPlan): Strongroom | undefined {
  const cells = planCellsOf(plan.floors[0].cuts);
  const rng = createRng(plan.seed * 5381 + 407);
  const ownerAt = new Map(plan.rooms.flatMap((room) => Array.from({ length: room.floorsHigh }, (_, i) => room.cells.map((cell) => [`${room.floor + i} ${cell}`, room] as const)).flat()));
  const waysOf = new Map<string, Opening[]>();
  for (const way of plan.openings) {
    const [one, other] = way.between.map((cell) => ownerAt.get(`${way.floor} ${cell}`));
    if (!one || !other || one === other) continue;
    for (const { id } of [one, other]) waysOf.set(id, [...(waysOf.get(id) ?? []), way]);
  }
  const joined = joinedTo(plan, ownerAt);
  // Whatever else is made of a room: a stair in it, a door to a gallery, a passage or a wall to break through, an arch that it is carried on.
  const spoken = new Set([
    ...plan.stairs.flatMap(({ bottom, top }) => [bottom, top]).map(({ floor, cell }) => ownerAt.get(`${floor} ${cell}`)?.id),
    ...plan.walkways.flatMap(({ doors }) => doors).flatMap(({ floor, between }) => between.map((cell) => ownerAt.get(`${floor} ${cell}`)?.id)),
    ...plan.gates.map(({ floor, cell }) => ownerAt.get(`${floor} ${cell}`)?.id),
    ...[...plan.arches, ...(plan.channel?.bridges ?? [])].flatMap(({ rooms }) => rooms),
    // The family's has a table against its wall, and a sunken room has a ledge there.
    ...(plan.recipe.strongroom === 'family' ? plan.underground?.sunkenHalls ?? [] : []).map(({ room }) => room),
    plan.dungeon?.room, plan.dungeon?.breach?.room, plan.underground?.wayUnder?.room,
  ]);
  const walked = new Set(plan.routes.flat().map(({ floor, cell }) => ownerAt.get(`${floor} ${cell}`)?.id));
  const well = plan.recipe.strongroom === 'clock' ? plan.stairwells.find(({ isMagic }) => !isMagic) : undefined;
  const middle = well && cells.get(well.cells[4])?.centre;

  return plan.rooms.flatMap((room) => {
    const { id, kind, floor, floorsHigh, cells: own, openToSky, place, connection, purpose } = room;
    if (!KINDS.has(kind) || floor > HIGHEST || floorsHigh > 1 || openToSky || place || connection || purpose || own.length < SMALLEST || own.length > LARGEST || spoken.has(id) || walked.has(id)) return [];
    const ways = waysOf.get(id) ?? [];
    if (ways.length !== 1 || ways[0].kind !== 'doorway' || ways[0].floor !== floor) return [];
    const [way] = ways;
    const [inside, outside] = own.includes(way.between[0]) ? way.between : [way.between[1], way.between[0]];
    const before = ownerAt.get(`${floor} ${outside}`)!;
    if (NOT_BEFORE.has(before.kind) || !joined.has(before.id)) return [];
    const within = new Set(own);
    const walls = own.flatMap((cell) => cells.get(cell)!.sides).filter(({ beyond }) => !beyond || (!within.has(beyond) && !ownerAt.has(`${floor} ${beyond}`))).length;
    const [x, y] = cells.get(outside)!.centre;
    const far = middle ? Math.hypot(x - middle[0], y - middle[1]) : 0;
    const worth = -floor * WORTH.lower + (walked.has(before.id) ? WORTH.walkedBy : 0) + (Math.hypot(way.edge[0][0] - way.edge[1][0], way.edge[0][1] - way.edge[1][1]) > 1.5 ? WORTH.wide : 0) + (LARGEST - own.length) * WORTH.cell - walls * WORTH.wall - far * WORTH.near + rng() * WORTH.chance;
    return [{ worth, own: { room: id, floor, before: before.id, between: [inside, outside], edge: way.edge } satisfies Strongroom }];
  }).sort((a, b) => b.worth - a.worth)[0]?.own;
}

/** The rooms that can be come to from the gate without going through the crown's. */
function joinedTo(plan: FloorPlan, ownerAt: ReadonlyMap<string, Room>): ReadonlySet<string> {
  const pairs = [...plan.openings.map(({ floor, between }) => between.map((cell) => ownerAt.get(`${floor} ${cell}`))), ...plan.stairs.map(({ bottom, top }) => [bottom, top].map(({ floor, cell }) => ownerAt.get(`${floor} ${cell}`)))];
  const next = new Map<string, string[]>();
  for (const [a, b] of pairs) {
    if (!a || !b || a === b || a.kind === 'topRoom' || b.kind === 'topRoom') continue;
    next.set(a.id, [...(next.get(a.id) ?? []), b.id]).set(b.id, [...(next.get(b.id) ?? []), a.id]);
  }
  const seen = new Set(plan.rooms.filter(({ kind }) => kind === 'gateHall').map(({ id }) => id));
  for (const here of seen) for (const there of next.get(here) ?? []) seen.add(there);
  return seen;
}
