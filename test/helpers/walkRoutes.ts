import type { FloorPlan, Route, Spot } from '../../src/floorplan/floorPlan';
import { completeCells, H, type Point } from '../../src/grid/grid';
import type { Approach } from '../../src/castle/approach';
import { entrancesOf, outOfFrame, wayOut } from '../../src/castle/entrances';
import type { Level } from '../../src/player/level';
import { tick, type Player } from '../../src/player/movement';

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
    if (!isStraight(spot) && !arrivedByStair && spot.cell !== plan.crown.cell) places.push({ at: centre(spot.cell), height: heightOf(spot.floor), name });
    if (next) places.push({ at: between(spot.floor, spot.cell, next.cell), height: isStraight(spot) && isStraight(next) ? NaN : heightOf(spot.floor), name: `the way on from ${name}` });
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
