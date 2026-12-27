import type { FloorPlan, Opening, Route, Spot, Walkway } from '../../src/floorplan/floorPlan';
import { placeOn, stairDeck } from '../../src/floorplan/walkways';
import { completeCells, H, type Point } from '../../src/grid/grid';
import type { Approach } from '../../src/castle/approach';
import { entrancesOf, outOfFrame, wayOut } from '../../src/castle/entrances';
import type { Level } from '../../src/player/level';
import { placePlayer, tick, type Player } from '../../src/player/movement';

/** Somewhere to walk to, and its floor's height. */
export interface Waypoint { at: Point; height: number; name: string }

/** Floors are 2 apart: 4 m. */
const heightOf = (floor: number) => (floor - 1) * 2;

/**
 * The places a route goes through, worked out from the plan alone: the middle of each way through, the middle of each
 * cell, round each spiral stair, up or down, and up the middle of each flight of an open stairwell.
 */
export function waypointsOf(plan: FloorPlan, route: Route): Waypoint[] {
  const cells = new Map(completeCells(plan.floors[0].cuts).map((cell) => [cell.id, cell]));
  const centre = (id: string): Point => [cells.get(id)!.u * H, cells.get(id)!.v * H];
  const middle = ([p, q]: readonly [Point, Point]): Point => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const between = (floor: number, one: string, other: string) => {
    const opening = plan.openings.find((o) => o.floor === floor && o.between.includes(one) && o.between.includes(other));
    if (!opening) throw new Error(`no way from ${one} to ${other} on floor ${floor}`);
    return middle(opening.edge);
  };
  const isStraight = ({ floor, cell }: Spot) => plan.stairs.some(({ kind, room, bottom }) => kind === 'straight'
    && (floor === bottom.floor || floor === bottom.floor + 1) && plan.rooms.find(({ id }) => id === room)!.cells.includes(cell));
  const sunken = new Map((plan.underground?.sunkenHalls ?? []).flatMap(({ room, depth, steps }) => plan.rooms.find(({ id }) => id === room)!.cells
    .map((cell) => [cell, steps.some((one) => one.cell === cell) ? NaN : depth])));
  /** The height of the floor in a cell: further down in a sunken hall, and on the steps into one wherever they are. */
  const floorOf = ({ floor, cell }: Spot) => heightOf(floor) - (floor === 1 ? sunken.get(cell) ?? 0 : 0);
  const places: Waypoint[] = [{ at: middle(plan.gate.edge), height: 0, name: 'the gate' }];
  route.forEach((spot, i) => {
    const next = route[i + 1];
    const name = `${spot.cell} on floor ${spot.floor}`;
    if (next && next.floor > spot.floor) {
      const stair = plan.stairs.find(({ bottom }) => bottom.floor === spot.floor && bottom.cell === spot.cell)!;
      if (stair.kind === 'straight') return;
      if (stair.kind === 'flight') {
        places.push({ at: centre(spot.cell), height: heightOf(spot.floor), name });
        // A flight's middle cell is level, half way up.
        stair.over!.forEach((cell, k) => places.push({ at: centre(cell), height: k === 1 ? heightOf(spot.floor) + 1 : NaN, name: `the flight over ${cell} from ${name}` }));
        return;
      }
      const [x, y] = centre(spot.cell);
      const [dx, dy] = between(spot.floor, route[i - 1].cell, spot.cell);
      const start = Math.atan2(dy - y, dx - x);
      for (let k = 0; k <= 8; k++) {
        const angle = start + (k * Math.PI) / 4;
        places.push({ at: [x + 0.65 * Math.cos(angle), y + 0.65 * Math.sin(angle)], height: NaN, name: `the stair at ${name}` });
      }
      places.push({ at: between(next.floor, spot.cell, route[i + 2].cell), height: heightOf(next.floor), name: `the head of the stair at ${name}` });
      return;
    }
    if (next && next.floor < spot.floor) {
      if (isStraight(spot)) return;
      // Down a spiral stair: the same way round as up, but backwards.
      const [x, y] = centre(spot.cell);
      const [dx, dy] = between(next.floor, spot.cell, route[i + 2].cell);
      const start = Math.atan2(dy - y, dx - x);
      for (let k = 8; k >= 0; k--) {
        const angle = start + (k * Math.PI) / 4;
        places.push({ at: [x + 0.65 * Math.cos(angle), y + 0.65 * Math.sin(angle)], height: NaN, name: `the stair down at ${name}` });
      }
      places.push({ at: between(next.floor, spot.cell, route[i + 2].cell), height: heightOf(next.floor), name: `the foot of the stair down at ${name}` });
      return;
    }
    const arrivedByStair = i > 0 && route[i - 1].floor !== spot.floor && plan.stairs.some(({ kind, bottom, top }) => kind !== 'flight'
      && [bottom, top].some(({ floor, cell }) => floor === spot.floor && cell === spot.cell));
    if (!isStraight(spot) && !arrivedByStair && spot.cell !== plan.crown.cell) places.push({ at: centre(spot.cell), height: floorOf(spot), name });
    if (next) places.push({ at: between(spot.floor, spot.cell, next.cell), height: isStraight(spot) && isStraight(next) ? NaN : isStraight(spot) || isStraight(next) ? (spot.floor > 0 && next.floor > 0 ? heightOf(spot.floor) : NaN) : [floorOf(spot), floorOf(next)].reduce((a, b) => (Number.isNaN(a) ? b : Number.isNaN(b) ? a : Math.max(a, b))), name: `the way on from ${name}` });
  });
  return places;
}

/** From where the player starts on the road, up it and in through all that stands before the front gate. */
export function wayUp(plan: FloorPlan, approach: Approach | null): Waypoint[] {
  if (!approach) return [];
  const [entrance] = entrancesOf(plan);
  return [
    ...approach.path.slice(0, approach.start + 1).map(({ at }, i): Waypoint => ({ at, height: NaN, name: `place ${i} of the road` })).reverse(),
    ...wayOut(plan).places.slice(1).reverse().map(([u, v]): Waypoint => ({ at: outOfFrame(entrance, u, v), height: NaN, name: `${v.toFixed(1)} before the gate` })),
  ];
}

/** Walks straight to each place in turn. Says where it got stuck, or what floor it was on when it should not have been. */
export function walkTo(level: Level, player: Player, places: readonly Waypoint[]): { player: Player; ticks: number } {
  let ticks = 0;
  for (const { at: [x, y], height, name } of places) {
    let near = 0;
    while (Math.hypot(x - player.x, y + player.z) > 0.06) {
      if (++near > 600) throw new Error(`stuck at ${player.x.toFixed(2)}, ${(-player.z).toFixed(2)}, ${player.y.toFixed(2)} up, on the way to ${name} at ${x.toFixed(2)}, ${y.toFixed(2)}`);
      const yaw = Math.atan2(player.x - x, y + player.z);
      const isFar = Math.hypot(x - player.x, y + player.z) > 0.4;
      player = tick(level, { ...player, yaw }, { right: 0, forward: 1, fast: isFar });
    }
    ticks += near;
    if (!Number.isNaN(height) && Math.abs(player.y - height) > 0.05) throw new Error(`at ${name} the feet are ${player.y.toFixed(2)} up, not ${height}`);
  }
  return { player, ticks };
}

/** Half way between a walkway's wall and its balustrade, from the wall's middle. */
const ON_WALKWAY = 0.44;

/**
 * All of a walkway, on foot: from inside the room behind its first door, out and to both of its ends, or all the way
 * round, and in by its last door. An outside stair is climbed from the ground of its court.
 */
export function waypointsOnWalkway(walkway: Walkway): Waypoint[] {
  const { id, kind, sides, doors, floor, isRing, footFirst } = walkway;
  const lengths = sides.map(({ edge: [p, q] }) => Math.hypot(q[0] - p[0], q[1] - p[1]));
  const deck = heightOf(floor);
  const on = (side: number, along: number, out: number): Point => placeOn(walkway, side, along, out);
  const sideOf = ({ edge: [p, q] }: Opening) => sides.findIndex(({ edge: [r, s] }) => Math.hypot((p[0] + q[0] - r[0] - s[0]) / 2, (p[1] + q[1] - r[1] - s[1]) / 2) < 1e-6);
  const through = (door: Opening, out: number): Waypoint => ({ at: on(sideOf(door), lengths[sideOf(door)] / 2, out), height: deck, name: `the door of ${id} (${kind}), ${out} out` });
  const [first, last] = [doors[0], doors.at(-1)!];
  /** Along one side, clear of the corners at its ends, the way its number says. */
  const alongSide = (side: number, isForwards: boolean, height: number): Waypoint[] => {
    const [a, b] = [0.44, lengths[side] - 0.44];
    return (isForwards ? [a, b] : [b, a]).map((along) => ({ at: on(side, along, ON_WALKWAY), height, name: `side ${side} of ${id} (${kind})` }));
  };
  if (kind === 'outsideStair') {
    const { pieces } = stairDeck(walkway);
    const [foot] = pieces;
    const start = footFirst ? foot.from - 0.35 : foot.to + 0.35;
    // Up it by the ends of each piece of it, but in a corner only where the two sides' middles cross.
    const climbed = pieces.flatMap(({ side, from, to, low, high }): Waypoint[] => {
      const ends = footFirst ? [[from, low], [to, high]] : [[to, high], [from, low]];
      return ends.filter(([along]) => along > 0.3 && along < lengths[side] - 0.3).map(([along, z]) => ({ at: on(side, along, ON_WALKWAY), height: Number.isInteger(z) && z === deck ? z : NaN, name: `${along.toFixed(2)} along side ${side} of ${id} (${kind})` }));
    });
    return [{ at: on(foot.side, start, ON_WALKWAY), height: 0, name: `the foot of ${id}` }, ...climbed, through(first, ON_WALKWAY), through(first, 0), through(first, -0.3)];
  }
  const count = sides.length;
  const begin = sideOf(first);
  const way = [through(first, -0.3), through(first, 0), through(first, ON_WALKWAY)];
  if (isRing) for (let k = 0; k <= count; k++) way.push(...alongSide((begin + k) % count, true, deck));
  else {
    for (let side = begin; side < count; side++) way.push(...alongSide(side, true, deck));
    for (let side = count - 1; side >= 0; side--) way.push(...alongSide(side, false, deck));
  }
  if (last === first) return way;
  if (!isRing) for (let side = 0; side < sideOf(last); side++) way.push(...alongSide(side, true, deck));
  else for (let side = (begin + 1) % count; side !== sideOf(last); side = (side + 1) % count) way.push(...alongSide(side, true, deck));
  return [...way, through(last, ON_WALKWAY), through(last, 0), through(last, -0.3)];
}

/** Walks all of a walkway from where it starts. */
export function walkWalkway(level: Level, walkway: Walkway): Player {
  const [start, ...rest] = waypointsOnWalkway(walkway);
  return walkTo(level, placePlayer(start.at[0], start.height + 0.05, -start.at[1], 0), rest).player;
}
