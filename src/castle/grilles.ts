// Closed gates and portcullises in walls between two real spaces: each can be seen through from both sides, and walked
// through from neither (docs/DOORS.md). They are no ways of the plan's, so its routes and ways in stay as they were.
import { distance } from '../architecture/plan';
import type { Room } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import { isIndoors, isRoom, type Grille, type Storeys } from './storeys';

/** The share of a way that its bars leave open, for light. */
export const OPEN_BETWEEN_BARS = 0.65;
export const openShare = ({ kind }: Pick<Grille, 'kind'>): number => (kind === 'open arch' ? 1 : kind === 'loose stones' ? 0 : OPEN_BETWEEN_BARS);

/** What a grille is for, each with the most of them in a castle. */
const MOST = { court: 4, gateHall: 2, overlook: 3, hall: 3, room: 3, corridor: 3 };
type Use = keyof typeof MOST;
/** Of two that would do, the one more worth having comes first, but for chance. */
const WORTH: Record<Use, number> = { overlook: 4, court: 3, gateHall: 3, hall: 3, room: 2, corridor: 1.5 };
/** How far they keep from each other on a floor (and never one over another), and from a way between the same two spaces. */
const APART = 4;
const FROM_A_WAY = 3;

/** The dungeon has bars of its own. */
const isOfDungeon = ({ purpose }: Room) => purpose === 'dungeon' || purpose === 'dungeon cell';
const PASSAGES: readonly Room['kind'][] = ['corridor', 'chamber', 'gateHall', 'greatHall', 'destinationRoom', 'topRoom'];

/** What a grille from one space into another would be, or nothing if it would not read well. `isOver` is from up over the first one's floor. */
function useOf(one: Room, other: Room, isOver: boolean): { use: Use; kind: Grille['kind']; way: Grille['way'] } | undefined {
  const [a, b] = [one.kind, other.kind];
  const has = (kind: Room['kind']) => a === kind || b === kind;
  if (isOver) return one.kind === 'greatHall' ? { use: 'overlook', kind: 'iron gate', way: 'grille' } : undefined;
  if (has('courtyard')) return has('chamber') ? undefined : { use: 'court', kind: 'portcullis', way: 'greatGrille' };
  if (has('gateHall')) return { use: 'gateHall', kind: 'portcullis', way: 'greatGrille' };
  if (has('greatHall')) return { use: 'hall', kind: 'iron gate', way: 'greatGrille' };
  if (has('topRoom') || has('destinationRoom')) return { use: 'room', kind: 'iron gate', way: 'grille' };
  return a === 'corridor' && b === 'corridor' ? { use: 'corridor', kind: 'iron gate', way: 'grille' } : undefined;
}

/** `isTaken` says which walls have something else in them already. */
export function chooseGrilles(storeys: Storeys, chance: (name: string) => number, isTaken: (floor: number, cell: string, side: number) => boolean): Grille[] {
  const { plan } = storeys;
  const middleOf = ([p, q]: readonly [Point, Point]): Point => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const pairOf = (one: Room, other: Room) => [one.id, other.id].sort().join(' ');
  /** The ways there are between two spaces already. */
  const joined = new Map<string, { floor: number; at: Point }[]>();
  for (const { floor, between, edge } of plan.openings) {
    const [a, b] = between.map((cell) => storeys.at(floor, cell));
    if (!isRoom(a) || !isRoom(b) || a === b) continue;
    joined.set(pairOf(a, b), [...(joined.get(pairOf(a, b)) ?? []), { floor, at: middleOf(edge) }]);
  }

  const found: { grille: Grille; use: Use; pair: string; rooms: string[]; at: Point; by: number }[] = [];
  for (const one of plan.rooms) {
    if (!isIndoors(one) || !PASSAGES.includes(one.kind) || isOfDungeon(one)) continue;
    for (const cell of one.cells) {
      for (let floor = one.floor; floor <= storeys.topFloorOf(one, cell); floor++) {
        storeys.cells.get(cell)!.sides.forEach((side, i) => {
          const { beyond, length, from, to } = side;
          const other = storeys.at(floor, beyond);
          // Between two floors on a level, or from a room into the upper part of a hall.
          if (!beyond || length < 1.5 || !isRoom(other) || other === one || other.floor !== floor) return;
          if (other.kind !== 'courtyard' && !(isIndoors(other) && PASSAGES.includes(other.kind) && !isOfDungeon(other))) return;
          const stand = storeys.standing(floor, cell, side);
          if (stand.kind !== 'wall' || stand.opening || storeys.opening(floor, cell, beyond) || isTaken(floor, cell, i)) return;
          if (storeys.hasSharpEnd(cell, side) || storeys.hasSharpEnd(beyond, side)) return;
          const isOver = floor > one.floor;
          const wanted = useOf(one, other, isOver);
          if (!wanted) return;
          const [pair, at] = [pairOf(one, other), middleOf([from, to])];
          // Beside an open door into the same room there is nothing new to see.
          if (joined.get(pair)?.some((way) => (wanted.use !== 'court' && !isOver) || way.floor === floor && distance(way.at, at) < FROM_A_WAY)) return;
          const { use, kind, way } = wanted;
          const by = WORTH[use] * (0.5 + chance(`grille ${floor} ${[cell, beyond].sort().join(' ')}`));
          found.push({ grille: { floor, between: [cell, beyond], edge: [from, to], kind, way }, use, pair, rooms: [one.id, other.id], at, by });
        });
      }
    }
  }

  const left = { ...MOST };
  const kept: typeof found = [];
  for (const next of found.sort((a, b) => b.by - a.by)) {
    if (left[next.use] === 0) continue;
    if (kept.some(({ grille, pair, at }) => pair === next.pair && next.use !== 'court' || distance(at, next.at) < (grille.floor === next.grille.floor ? APART : 1))) continue;
    left[next.use]--;
    kept.push(next);
  }
  return kept.map(({ grille }) => grille);
}
