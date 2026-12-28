// A scene past a guard on the stairs: he walks from a landing of an open stairwell out through its door and back, and
// whoever goes up waits on the steps, under his feet, until he turns. The steps up to the landing and on from it are the
// places of the scene (`watchOn` in `place.ts`), each at its own height. Plain data.
import type { DressedCastle } from '../../castle/dressCastle';
import type { Stairwell } from '../../floorplan/floorPlan';
import type { Point } from '../../grid/grid';
import type { HowLit } from '../../guards/senses';
import { fits } from '../../play/body';
import type { Level } from '../../player/level';
import { metres } from '../../scale';
import type { Round } from '../frame';
import { WATCHING } from './measures';
import { watchOn, type Setting, type Watch } from './place';
import type { GuardRound, Spot } from './round';

/** The steps are looked at so far apart, and so far down from the landing and up from it. */
const STEP = metres(0.2);
const APART = metres(0.8);
const [BELOW, ABOVE] = [metres(9), metres(4.4)];
/** From one place to the next along the steps no higher than this. */
const RISES = metres(0.3);
/** He goes so far out through the door, at least and at most. */
const OUT = [metres(3.4), metres(9)] as const;

/** The way up a flight, or down it, as places on the steps: from the middle of one landing to that of the next. */
function stepsOf({ storeys }: Pick<DressedCastle, 'storeys'>, level: Level, cells: readonly string[], y: number): Spot[] | undefined {
  const middles = cells.map((cell): Point => storeys.cells.get(cell)!.centre);
  const found: Spot[] = [];
  let height = y;
  for (let i = 1; i < middles.length; i++) {
    const [[ax, ay], [bx, by]] = [middles[i - 1], middles[i]];
    const long = Math.hypot(bx - ax, by - ay);
    for (let far = i === 1 ? 0 : STEP; far <= long; far += STEP) {
      const [x, z] = [ax + ((bx - ax) * far) / long, -(ay + ((by - ay) * far) / long)];
      const floor = level.surfaceBelow(x, z, height + RISES, height - RISES);
      if (floor === undefined) return undefined;
      height = floor;
      found.push({ x, y: height, z });
    }
  }
  return found;
}

/** Every so many of the places along a way, no further than `most` along it. */
function spaced(way: readonly Spot[], most: number): Spot[] {
  const kept = [way[0]];
  let [along, last] = [0, 0];
  for (let i = 1; i < way.length; i++) {
    along += Math.hypot(way[i].x - way[i - 1].x, way[i].z - way[i - 1].z);
    if (along > most) break;
    if (along - last >= APART) { kept.push(way[i]); last = along; }
  }
  return kept;
}

/** The scene's places at the landing on a floor of a stairwell, for whoever comes up to it and goes on up; nothing where a flight is missing. */
export function settingAt(dressed: Pick<DressedCastle, 'storeys'>, level: Level, well: Stairwell, floor: number): Setting | undefined {
  const { stairs } = dressed.storeys.plan;
  const landing = well.landings[floor - well.from];
  const flight = (from: number) => stairs.find(({ kind, bottom, over }) => kind === 'flight' && bottom.floor === from && over?.every((cell) => well.cells.includes(cell)));
  const [below, above] = [flight(floor - 1), flight(floor)];
  if (!landing || !below || !above) return undefined;
  const y = (floor - 1) * 2;
  const down = stepsOf(dressed, level, [below.top.cell, ...[...below.over!].reverse(), below.bottom.cell], y);
  const up = stepsOf(dressed, level, [above.bottom.cell, ...above.over!, above.top.cell], y);
  if (!down || !up) return undefined;
  const [lower, upper] = [spaced(down, BELOW).slice(1).reverse(), spaced(up, ABOVE).slice(1)];
  if (lower.length < 4 || upper.length < 3) return undefined;
  const spots = [...lower, down[0], ...upper];
  const far = (i: number) => Math.hypot(spots[i + 1].x - spots[i].x, spots[i + 1].z - spots[i].z);
  const next = spots.map((_, i) => [...(i > 0 ? [{ to: i - 1, far: far(i - 1) }] : []), ...(i + 1 < spots.length ? [{ to: i + 1, far: far(i) }] : [])]);
  const [p, q] = [spots.at(-2)!, spots.at(-1)!];
  const long = Math.hypot(q.x - p.x, q.z - p.z);
  return { ground: { spots, next, inside: spots.map(() => true), toChest: new Map(), toEyes: new Map() }, entry: 0, exit: spots.length - 1, out: { x: (q.x - p.x) / long, z: (q.z - p.z) / long }, isOnStair: true };
}

/** The rounds he may have there: out from the landing's middle, or a little to a side, through its door, to look along what is beyond it, and back to look down the steps, or over the open middle. */
export function landingRounds({ storeys }: Pick<DressedCastle, 'storeys'>, level: Level, well: Stairwell, floor: number, round: Round): GuardRound[] {
  const landing = well.landings[floor - well.from];
  const { centre: [cx, cy] } = storeys.cells.get(landing)!;
  const y = (floor - 1) * 2;
  const { pace, stands: [least, most] } = WATCHING[round];
  const doors = storeys.plan.openings.filter(({ floor: own, between }) => own === floor && between.includes(landing) && between.some((cell) => !well.cells.includes(cell)));
  return doors.flatMap(({ edge: [[ax, ay], [bx, by]] }) => {
    const [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
    const long = Math.hypot(mx - cx, my - cy);
    const [dx, dy] = [(mx - cx) / long, (my - cy) / long];
    const at = (far: number): Spot | undefined => {
      const [x, z] = [cx + dx * far, -(cy + dy * far)];
      const height = level.surfaceBelow(x, z, y + metres(0.2), y - metres(0.2));
      return height !== undefined && fits(level, { x, y: height, z }) ? { x, y: height, z } : undefined;
    };
    const free: Spot[] = [];
    for (let far = 0; far <= OUT[1]; far += STEP) {
      const spot = at(far);
      if (!spot) break;
      free.push(spot);
    }
    // Facing out through the door is `out`; a yaw of 0 looks along -z.
    const out = Math.atan2(-dx, dy);
    return [free.length - 1, Math.floor(free.length * 0.75)].flatMap((k) => (k * STEP < OUT[0] ? [] : [Math.PI / 2, -Math.PI / 2, 0].flatMap((side) => [Math.PI, Math.PI * 0.75, -Math.PI * 0.75].map((back): GuardRound => ({
      posts: [{ ...free[0], yaw: out + back, stands: least }, { ...free[k], yaw: out + side, stands: most }], pace,
    })))));
  });
}

/** The scene on the stairs of a stairwell that somebody goes up, at one of its landings between the first and the last; the lowest of those that are wanted that will do. */
export function* findLandingWatch(dressed: Pick<DressedCastle, 'storeys'>, level: Level, well: Stairwell, room: string, round: Round, seed: number, howLit: HowLit, isWanted: (floor: number) => boolean = () => true): Generator<void, Watch | undefined> {
  if (!level.cast) return undefined;
  for (let floor = well.from + 1; floor < well.to; floor++) {
    if (!isWanted(floor)) continue;
    yield;
    const rounds = landingRounds(dressed, level, well, floor, round);
    const setting = rounds.length ? settingAt(dressed, level, well, floor) : undefined;
    const watch = setting && (yield* watchOn(level, round, seed, room, setting, howLit, rounds));
    if (watch) return watch;
  }
  return undefined;
}
