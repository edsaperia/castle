// Where the castle's flags, pennants and banners are, as plain data worked out from the dressed castle. Nothing here
// draws. No cloth crosses a window, a way through or another cloth, however the wind blows (docs/FLAGS.md).
import { direction, distance, insetOutline, leftOf } from '../architecture/plan';
import { MERLON_TOP } from '../architecture/battlements';
import { BANNER, FLAG, fitBanner, PENNANT, pennantHeight } from '../fitting';
import type { Point } from '../grid/grid';
import { HOUSES } from '../materials/flags';
import { REACH } from '../props/cloths';
import { metres } from '../scale';
import { BUTTRESS_WIDTH, standingUp } from './buttresses';
import { chanceOf } from './chance';
import { livingOf } from './means';
import type { DressedCastle } from './dressCastle';
import { away, strip } from './footprint';
import { FLOOR, HALF_WALL, PIER, wayThrough } from './measures';
import { LANTERN } from './lamps';
import { isBeforeSpit } from './machines/spitPlace';
import { isUnderChains } from './machines/wheelPlace';
import type { Place } from './meshData';
import { FINIAL_TOP, PINNACLE, SPIRE_PROFILE, spireShape, type SpireShape } from './roofs';
import { isBuilt, isIndoors, isRoom, type PlanCell, type Side, type Storeys } from './storeys';

/** A cloth that flies from a pole. */
export interface FlownCloth {
  kind: 'Flag' | 'Pennant';
  /** What its pole stands on. */
  on: 'spire' | 'pinnacle' | 'battlement';
  /** The foot of its pole, in plan coordinates. */
  at: Place;
  pole: number;
  width: number;
  height: number;
  /** Whose arms are on it: 0 is the castle's own house, and the others are its guests. */
  house: number;
}

/** A banner on a rod. */
export interface HungCloth {
  /** The room it hangs overhead in, or null on an outside wall. */
  room: string | null;
  /** The middle of the top of its rod, on the wall's face; or overhead, where its cords are fixed. */
  at: Place;
  /** The way it faces, in radians anticlockwise from the plan's x. */
  facing: number;
  width: number;
  middles: number;
  /** From the top of its rod to its foot. */
  height: number;
  /** The length of its cords, overhead. */
  cords: number;
  house: number;
}

export interface CastleCloths {
  flown: FlownCloth[];
  hung: HungCloth[];
  /** The way the wind blows over the castle, in radians anticlockwise from the plan's x. */
  windWay: number;
}

/** Lengths of what flies, along the wind. Its height and its pole follow from that. */
const FLOWN = { keep: metres(4.2), tower: metres(2.7), pennant: metres(4.4), pinnacle: metres(1.3), battlement: metres(2) };
/** A pole goes this far above what it stands on before the lower corner of its cloth. */
const CLEAR_POLE = metres(0.5);
/** Room left between a cloth and whatever it might touch. */
const SPARE = metres(0.16);
/** The same, for the edge of a window or a way: its moulding is 0.065 wide, and more at its corners. */
const ROUND_HOLE = metres(0.22);
/** Walls, with their piers and ledges, stand out this far past the cells they are round. */
const WALLS_OUT = 0.22;
/** The highest thing at the edge of a roof or a walk is the capped post where its battlements turn. */
const EDGE_TOP = 0.85;
/** What is left of a tower that has lost its spire is no higher than this. */
const BROKEN_TOP = 2.7;
/** Streamers along a battlement are at least this far apart, and fly over the heads of those who walk there. */
const STREAMERS_APART = 2.1;
const STREAMER_POLE = metres(2.9);

/** A banner on an outside wall starts this far over the ground, or over a walk or a court. */
const OVERHEAD = 1.05;
/** Under the ledge at the top of a wall. */
export const UNDER_LEDGE = 0.25;
/** No banner is longer than three storeys, and none under this is worth hanging outside. */
const LONGEST = 3 * FLOOR;
const SHORTEST = metres(3);
/** Banners in a row are at least this far apart, middle to middle. */
const BANNERS_APART = 1.6;
/** The foot of a banner overhead is this far over the floor: 2.6 m. */
const OVER_FLOOR = metres(2.6);
const MOST_OVERHEAD = 5;

type Chance = (name: string) => number;

/** What it needs of a castle: its walls and roofs, and the lamps in its halls. */
type Hangable = Pick<DressedCastle, 'plan' | 'storeys' | 'roofs' | 'windows' | 'onWalls' | 'wideCeilings' | 'lamps' | 'buttresses'>;

export function placeCloths(dressed: Hangable): CastleCloths {
  const chance = chanceOf(dressed.plan.seed);
  const { banners = 1 } = livingOf(dressed.plan.recipe.means);
  return {
    flown: flyFromTops(dressed, chance),
    // A house that can't afford dyes has its colours on what is painted, and on the flags over its towers (#213).
hung: banners === 0 ? [] : [...hangOutside(dressed, chance), ...hangOverhead(dressed, chance).filter(({ room }, i) => banners >= 1 || chance(`spared ${room} ${i}`) < banners)],
    windWay: chance('wind') * 2 * Math.PI,
  };
}

/** One of the guests' houses now and then, and otherwise the castle's own. */
const houseFor = (chance: Chance, name: string, guests: number): number =>
  (chance(`guest ${name}`) < guests ? 1 + Math.floor(chance(`house ${name}`) * (HOUSES - 1)) : 0);

// What flies.

/** How high the castle is at any place in plan: its roofs, spires, battlements and pinnacles. */
class Tops {
  private readonly cells = new Map<string, { roof: number; highest: number; centre: Point; spire?: SpireShape & { foot: number; at: PlanCell; reach: number } }>();

  constructor(private readonly storeys: Storeys, roofs: DressedCastle['roofs'], shapeOf: (cell: string) => SpireShape) {
    for (const [id, cell] of storeys.cells) {
      let floor = storeys.highest;
      while (floor > 0 && storeys.at(floor, id) === undefined) floor--;
      if (floor === 0) continue;
      if (!isBuilt(storeys.at(floor, id))) {
        this.cells.set(id, { roof: (floor - 1) * FLOOR + EDGE_TOP, highest: (floor - 1) * FLOOR + EDGE_TOP, centre: cell.centre });
        continue;
      }
      const roof = roofs.get(`${floor + 1} ${id}`);
      const low = roof?.kind === 'broken' ? BROKEN_TOP : Math.max(EDGE_TOP, roof ? Math.max(...roof.rim, roof.middle) : 0);
      const spire = roof?.kind === 'spire' ? this.spireOn(cell, floor * FLOOR, shapeOf(id)) : undefined;
      this.cells.set(id, { roof: floor * FLOOR + low, highest: floor * FLOOR + (spire ? spire.height + FINIAL_TOP : low), centre: cell.centre, spire });
    }
  }

  private spireOn(cell: PlanCell, foot: number, shape: SpireShape) {
    return { ...shape, foot, at: cell, reach: distance(insetOutline(cell.cell.outline, shape.inset)[0], cell.centre) };
  }

  /** Whether anything within a distance of a pole could be higher than a height. */
  isAnyOver(height: number, pole: Point, reach: number): boolean {
    for (const { highest, centre, spire } of this.cells.values()) {
      if (highest <= height) continue;
      const away = distance(centre, pole);
      // A spire falls away under its own flag more steeply than the flag can hang. Its pinnacles are 1.17 high.
      if (away < 1e-6 && spire && height > spire.foot + 1.3) continue;
      // No cell's corners are further from its middle than an octagon's, 1.31.
      if (away < reach + 1.31 + WALLS_OUT) return true;
    }
    return false;
  }

  at(x: number, y: number): number {
    const id = this.storeys.cellAt(x, y);
    const top = id === undefined ? undefined : this.cells.get(id);
    if (!top) return 0;
    if (!top.spire) return top.roof;
    const { foot, height, hasPinnacles, reach, at: { cell, centre } } = top.spire;
    const share = distance([x, y], centre) / reach;
    const next = SPIRE_PROFILE.findIndex(([out]) => share >= out);
    let cone = 0;
    if (next < 0) cone = height + FINIAL_TOP;
    else if (next > 0) {
      const [[wide, low], [narrow, high]] = [SPIRE_PROFILE[next - 1], SPIRE_PROFILE[next]];
      cone = height * (low + ((wide - share) / (wide - narrow)) * (high - low));
    }
    const fromPinnacle = hasPinnacles ? Math.min(...cell.outline.map((corner) => distance(corner, [x, y]))) / PINNACLE.size : Infinity;
    // Its point runs down to its eaves, and under them it is a post.
    const pinnacle = fromPinnacle < 0.75 ? PINNACLE.high - fromPinnacle * 5 : fromPinnacle < 1.5 ? 5.3 : 0;
    return Math.max(top.roof, foot + cone, foot + PINNACLE.size * pinnacle);
  }
}

const TURNS = Array.from({ length: 16 }, (_, i): Point => [Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)]);
const DROOPS = [0.05, 0.4, 0.8, REACH.limp];

/** Whether a cloth touches nothing below it whichever way the wind blows, and however weakly. */
function fliesClear(tops: Tops, { at: [x, y, foot], pole, width, height, kind }: Omit<FlownCloth, 'house' | 'on'>): boolean {
  if (!tops.isAnyOver(foot + pole - height - width * Math.sin(REACH.limp) - SPARE, [x, y], width)) return true;
  for (const droop of DROOPS) {
    for (let along = 0.2; along < width + WALLS_OUT + 0.2; along += 0.2) {
      const share = Math.min(1, along / width);
      const lowest = foot + pole - height / 2 - (kind === 'Flag' ? height : pennantHeight(height, share)) / 2 - along * Math.sin(droop) - SPARE;
      const out = along * Math.cos(droop);
      // Out past its end, and to each side, for what stands out from the walls there.
      const aside = Math.min(WALLS_OUT, out * 0.5);
      for (const [dx, dy] of TURNS) {
        for (const side of [-aside, 0, aside]) if (tops.at(x + dx * out - dy * side, y + dy * out + dx * side) > lowest) return false;
      }
    }
  }
  return true;
}

/** Whether two cloths on poles could ever touch each other, or each other's poles. All fly the same way, so only one's length counts. */
export function couldTouch(a: FlownCloth, b: FlownCloth): boolean {
  const lowest = ({ at, pole, width, height }: FlownCloth) => at[2] + pole - height - width * Math.sin(REACH.limp) - SPARE;
  const [aTop, bTop] = [a.at[2] + a.pole + SPARE, b.at[2] + b.pole + SPARE];
  if (lowest(a) > bTop || lowest(b) > aTop) return false;
  return Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) < Math.max(a.width, b.width) + SPARE;
}

function flyFromTops({ plan, storeys, roofs, buttresses }: Hangable, chance: Chance): FlownCloth[] {
  const upright = standingUp(buttresses);
  /** Whether a cloth could blow against a buttress, a flying one or a pinnacle, or its pole stands in one. */
  const couldBlowOn = ({ at: [x, y, foot], pole, width, height }: FlownCloth) => upright.some(({ from, to, low, high }) =>
    low < foot + pole + SPARE && high > foot + pole - height - width * Math.sin(REACH.limp) - SPARE && away(strip(from, to, BUTTRESS_WIDTH / 2), [x, y]) < width + SPARE);
  const shapeOf = (cell: string) => spireShape(cell, cell === plan.crown.cell, chance);
  const tops = new Tops(storeys, roofs, shapeOf);
  const flown: FlownCloth[] = [];
  /** Flies the longest of some lengths that touches nothing. */
  const fly = (kind: FlownCloth['kind'], on: FlownCloth['on'], at: Place, lengths: readonly number[], house: number, poleOf?: number) => {
    for (const width of lengths) {
      const height = kind === 'Flag' ? width / FLAG.long : width * PENNANT.high * (on === 'spire' ? 1 : 1.3);
      const cloth: FlownCloth = { kind, on, at, width, height, house, pole: poleOf ?? height + CLEAR_POLE };
      if (flown.some((other) => couldTouch(cloth, other)) || couldBlowOn(cloth) || !fliesClear(tops, cloth)) continue;
      flown.push(cloth);
      return;
    }
  };
  const smaller = (length: number) => [length, length * 0.8, length * 0.6];

  const spires = [...roofs.values()].filter(({ kind }) => kind === 'spire').map(({ cell, floor }) => ({ cell: storeys.cells.get(cell)!, base: (floor - 1) * FLOOR }));
  // The keep's own flag first, over the crown, and then the highest towers'.
  spires.sort((a, b) => Number(b.cell.id === plan.crown.cell) - Number(a.cell.id === plan.crown.cell) || b.base - a.base);
  for (const { cell: { id, cell, centre }, base } of spires) {
    const { height, hasPinnacles } = shapeOf(id);
    const at: Place = [...centre, base + height + FINIAL_TOP - 0.06];
    const house = houseFor(chance, id, 0.3);
    if (id === plan.crown.cell) fly('Flag', 'spire', at, smaller(FLOWN.keep), 0);
    else if (cell.shape === 'octagon' && chance(`flag ${id}`) < 0.55) fly('Flag', 'spire', at, smaller(FLOWN.tower), house);
    else fly('Pennant', 'spire', at, smaller(FLOWN.pennant), house);
    if (!hasPinnacles) continue;
    cell.outline.forEach((corner, i) => {
      if (i % 2 === 0) fly('Pennant', 'pinnacle', [...corner, base + PINNACLE.size * PINNACLE.high - 0.05], smaller(FLOWN.pinnacle), house);
    });
  }

  for (const room of plan.rooms) {
    if (room.kind !== 'wallWalk') continue;
    for (const id of room.cells) {
      for (const side of storeys.cells.get(id)!.sides) {
        if (storeys.standing(room.floor, id, side).kind !== 'battlements') continue;
        // On the merlon at the side's start, in the middle of its thickness.
        const [along, inward] = [direction(side.from, side.to), leftOf(direction(side.from, side.to))];
        const at: Place = [side.from[0] + along[0] * 0.08 + inward[0] * 0.05, side.from[1] + along[1] * 0.08 + inward[1] * 0.05, (room.floor - 1) * FLOOR + MERLON_TOP - 0.02];
        if (flown.some((other) => other.on === 'battlement' && Math.hypot(other.at[0] - at[0], other.at[1] - at[1]) < STREAMERS_APART)) continue;
        fly('Pennant', 'battlement', at, [FLOWN.battlement], houseFor(chance, `streamer ${id}`, 0.25), STREAMER_POLE);
      }
    }
  }
  return flown;
}

// What hangs outside.

/** A rectangle on a wall: from and to along it, and up. */
interface Box { from: number; to: number; low: number; high: number }

/** A flat stretch of outside walls, all on one line and facing one way. Places along it are measured the way its walls run. */
interface Face {
  /** The way along it, and out from it. */
  along: Point;
  out: Point;
  /** How far out its walls' middles are from the plan's own middle. */
  off: number;
  /** Bare wall, storey by storey, as far as anything may hang on it. */
  walls: (Box & { floor: number })[];
  /** Windows, ways, piers, torches: nothing may cross these. */
  taken: Box[];
  /** Where the middle of a banner may be: the middles of walls, and where two meet. */
  middles: Set<number>;
}

const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1];
const round = (value: number) => Math.round(value * 1000) / 1000;

/** Every outside wall, as flat faces, with what is on them. */
function facesOf({ onWalls, storeys, roofs, windows, lamps }: Hangable): Face[] {
  const faces = new Map<string, Face>();
  /** The face that a side is on, seen from the open cell on its left. */
  const faceOf = ({ from, to }: Pick<Side, 'from' | 'to'>): { face: Face; start: number; end: number } => {
    const along = direction(from, to);
    const out = leftOf(along);
    const off = dot(from, out);
    const key = `${Math.round(Math.atan2(out[1], out[0]) * 100)} ${Math.round(off * 100)}`;
    if (!faces.has(key)) faces.set(key, { along, out, off, walls: [], taken: [], middles: new Set() });
    const face = faces.get(key)!;
    return { face, start: dot(from, face.along), end: dot(to, face.along) };
  };

  for (let floor = 1; floor <= storeys.highest; floor++) {
    const base = (floor - 1) * FLOOR;
    /** The ways walls leave each corner, in degrees: where they do not just run straight on, there is a pier. */
    const waysAt = new Map<string, Set<number>>();
    const outer: { side: Side; cell: PlanCell; opening: ReturnType<typeof wayThrough> | undefined }[] = [];
    const key = ([x, y]: Point) => `${Math.round(x * 1000)},${Math.round(y * 1000)}`;
    /** The same of battlements and parapets. */
    const lowWaysAt: typeof waysAt = new Map();
    const leave = (p: Point, q: Point, ways = waysAt) => {
      if (!ways.has(key(p))) ways.set(key(p), new Set());
      ways.get(key(p))!.add((Math.round((Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI) + 360) % 360);
    };
    for (const cell of storeys.cells.values()) {
      const here = storeys.at(floor, cell.id);
      if (here === 'solid') continue;
      const edges = roofs.get(`${floor} ${cell.id}`)?.edges;
      for (const [i, side] of cell.sides.entries()) {
        const stand = storeys.standing(floor, cell.id, side);
        if (edges?.[i] || stand.kind === 'battlements' || stand.kind === 'parapet') {
          leave(side.from, side.to, lowWaysAt);
          leave(side.to, side.from, lowWaysAt);
        }
        if (stand.kind !== 'wall') continue;
        leave(side.from, side.to);
        leave(side.to, side.from);
        if (!isIndoors(here)) outer.push({ side, cell, opening: stand.opening ? wayThrough(stand.opening, side.length) : undefined });
      }
    }
    for (const { side, cell: { id }, opening } of outer) {
      const { face, start, end } = faceOf(side);
      const here = storeys.at(floor, id);
      const over = storeys.at(floor + 1, id);
      const roof = roofs.get(`${floor} ${id}`);
      let low = 0;
      if (floor === 1 || isRoom(here)) low = OVERHEAD;
      // Over a roof that stands against the wall, and the ends of its battlements.
      if (roof) low = roof.kind !== 'pitched' ? Infinity : Math.max(EDGE_TOP, ...roof.rim, roof.middle) + SPARE;
      // A bridge's arches fill the storey under it.
      if (isRoom(over) && !isBuilt(over)) low = Infinity;
      if (isBuilt(over)) low = Infinity;
      const isTop = !isBuilt(storeys.at(floor + 1, side.beyond));
      if (low < FLOOR) face.walls.push({ from: start, to: end, low: base + low, high: base + FLOOR - (isTop ? UNDER_LEDGE : 0), floor });
      const middle = (start + end) / 2;
      if (opening) face.taken.push({ from: middle - opening.width / 2 - ROUND_HOLE, to: middle + opening.width / 2 + ROUND_HOLE, low: base - ROUND_HOLE, high: base + opening.top + ROUND_HOLE });
      for (const [corner, at, isStart] of [[side.from, start, true], [side.to, end, false]] as const) {
        const own = (Math.atan2(face.along[1], face.along[0]) * 180) / Math.PI + (isStart ? 0 : 180);
        /** How much of this wall is lost to others that leave the corner on its open side, and lean in over it as far out as a cloth can blow. */
        const lostTo = (ways: Iterable<number>) => Math.max(0, ...[...ways].map((way) => {
          const turn = (((isStart ? way - own : own - way) % 360) + 360) % 360;
          const angle = (turn * Math.PI) / 180;
          return turn < 1 || turn > 91 ? 0 : (REACH.rod + REACH.out) / Math.tan(angle) + WALLS_OUT / Math.sin(angle);
        }));
        const low = lostTo(lowWaysAt.get(key(corner)) ?? []);
        if (low > 0) face.taken.push({ from: at - low, to: at + low, low: base - SPARE, high: base + EDGE_TOP });
        const ways = waysAt.get(key(corner))!;
        const [one, other] = [...ways];
        if (ways.size === 2 && Math.abs(Math.abs(one - other) - 180) < 2) face.middles.add(round(at));
        else {
          const lost = Math.max(PIER + 0.04, lostTo(ways));
          face.taken.push({ from: at - lost, to: at + lost, low: base - SPARE, high: base + FLOOR });
        }
      }
      if (side.length > 0.99) face.middles.add(round(middle));
    }
  }
  for (const { cell, side, foot, top, width } of windows) {
    const { from, to } = storeys.cells.get(cell)!.sides[side];
    // From outside, the side runs the other way.
    const { face, start, end } = faceOf({ from: to, to: from });
    const middle = (start + end) / 2;
    face.taken.push({ from: middle - width / 2 - ROUND_HOLE, to: middle + width / 2 + ROUND_HOLE, low: foot - ROUND_HOLE, high: top + ROUND_HOLE });
  }
  for (const { from, to, low, high } of onWalls) {
    const { face, start, end } = faceOf({ from, to });
    face.taken.push({ from: start - SPARE, to: end + SPARE, low: low - SPARE, high: high + SPARE });
  }
  for (const { kind, room, at: [x, y, z] } of lamps) {
    if (room !== null) continue;
    for (const { along, out, off, taken } of faces.values()) {
      const away = dot([x, y], out) - off;
      // Room for the torch, and well over its flame. A lantern has a roof.
      if (away > 0 && away < 0.4) taken.push({ from: dot([x, y], along) - 0.25, to: dot([x, y], along) + 0.25, low: z - 0.3, high: kind === 'Lantern' ? z + LANTERN.high + SPARE : z + 1 });
    }
  }
  return [...faces.values()].filter(({ walls }) => walls.length > 0);
}

/** The stretches of a face, from low to high, that are bare for the whole of a width. */
function bareStretches({ walls, taken }: Pick<Face, 'walls' | 'taken'>, from: number, to: number): { low: number; high: number }[] {
  const stretches: { low: number; high: number }[] = [];
  const floors = new Map<number, typeof walls>();
  for (const wall of walls) if (wall.from < to && wall.to > from) floors.set(wall.floor, [...(floors.get(wall.floor) ?? []), wall]);
  for (const floor of [...floors.keys()].sort((a, b) => a - b)) {
    const own = floors.get(floor)!;
    const covered = own.reduce((sum, wall) => sum + Math.min(to, wall.to) - Math.max(from, wall.from), 0);
    if (covered < to - from - 1e-6) continue;
    const [low, high] = [Math.max(...own.map((wall) => wall.low)), Math.min(...own.map((wall) => wall.high))];
    const below = stretches.at(-1);
    if (below && Math.abs(below.high - low) < 1e-6) below.high = high;
    else stretches.push({ low, high });
  }
  return taken.filter((box) => box.from < to && box.to > from).reduce((left, box) => left.flatMap(({ low, high }) => {
    if (box.low >= high || box.high <= low) return [{ low, high }];
    return [{ low, high: box.low }, { low: box.high, high }].filter((part) => part.high - part.low > 0.1);
  }), stretches);
}

interface Banner { width: number; middles: number; height: number; top: number }

/** The largest banner that fits a face about each of some middles alike: nothing if none is long enough. */
function largestBanner(face: Face, middles: readonly number[], widest: number): Banner | undefined {
  let best: Banner | undefined;
  // Only what is near each of them matters, whatever the width.
  const near = middles.map((middle): Pick<Face, 'walls' | 'taken'> => {
    const isNear = ({ from, to }: Box) => from < middle + widest / 2 + SPARE && to > middle - widest / 2 - SPARE;
    return { walls: face.walls.filter(isNear), taken: face.taken.filter(isNear) };
  });
  for (const width of BANNER.widths) {
    if (width > widest) continue;
    // Its rod reaches a little past it on each side.
    const half = width / 2 + SPARE;
    const bare = middles.map((middle, i) => bareStretches(near[i], middle - half, middle + half));
    const inAll = bare.reduce((one, other) => one.flatMap((a) => other.flatMap((b) => {
      const both = { low: Math.max(a.low, b.low), high: Math.min(a.high, b.high) };
      return both.high > both.low ? [both] : [];
    })));
    for (const { low, high } of inAll) {
      const fit = fitBanner({ width, height: Math.min(LONGEST, high - low) });
      if (!fit || fit.width !== width || fit.height < SHORTEST) continue;
      if (!best || fit.width * fit.height > best.width * best.height + 1e-6) best = { ...fit, top: high };
    }
  }
  return best;
}

/** The corners in plan of the space a banner on a wall can move in. */
export function spaceOf({ at: [x, y], facing, width, room }: HungCloth): Point[] {
  const [out, along]: Point[] = [[Math.cos(facing), Math.sin(facing)], [-Math.sin(facing), Math.cos(facing)]];
  const [half, near, far] = [width / 2 + metres(0.1), room ? -0.15 : 0, room ? 0.15 : REACH.rod + REACH.out];
  return [[-half, near], [half, near], [half, far], [-half, far]].map(([a, o]): Point => [x + along[0] * a + out[0] * o, y + along[1] * a + out[1] * o]);
}

/** Whether two convex outlines overlap: they do unless some side of one has all of the other beyond it. */
function overlap(a: readonly Point[], b: readonly Point[]): boolean {
  return ![[a, b], [b, a]].some(([one, other]) => one.some((p, i) => {
    const q = one[(i + 1) % one.length];
    const n: Point = [q[1] - p[1], p[0] - q[0]];
    const reach = (points: readonly Point[]) => points.map((point) => dot(point, n));
    const [own, others] = [reach(one), reach(other)];
    return Math.min(...others) >= Math.max(...own) || Math.max(...others) <= Math.min(...own);
  }));
}

function hangOutside(dressed: Hangable, chance: Chance): HungCloth[] {
  const { plan } = dressed;
  const hung: HungCloth[] = [];
  const canHang = (next: HungCloth) => hung.every((other) => other.at[2] < next.at[2] - next.height - SPARE || next.at[2] < other.at[2] - other.height - SPARE || !overlap(spaceOf(other), spaceOf(next)));

  /** Where banners hang on each face already. */
  const onFace = new Map<Face, number[]>();
  /**
   * Hangs a face from one place outwards, in pairs that match each other to either side of it. Where only one of a pair
   * has room, it hangs alone if `isLoneFine`.
   */
  function hangFrom(face: Face, centre: number, reach: number, house: number, widest: number, least: number, isLoneFine: boolean) {
    const { along, out, off, middles } = face;
    if (!onFace.has(face)) onFace.set(face, []);
    const own = onFace.get(face)!;
    const hang = (at: readonly number[]): boolean => {
      if (at.some((middle) => own.some((other) => Math.abs(other - middle) < BANNERS_APART - 1e-3))) return false;
      const found = largestBanner(face, at, widest);
      if (!found || found.height < least) return false;
      const { width, middles: repeats, height, top } = found;
      const far = off + HALF_WALL;
      const next = at.map((middle): HungCloth => ({
        room: null, cords: 0, facing: Math.atan2(out[1], out[0]), width, middles: repeats, height, house,
        at: [along[0] * middle + out[0] * far, along[1] * middle + out[1] * far, top],
      }));
      if (!next.every(canHang)) return false;
      hung.push(...next);
      own.push(...at);
      return true;
    };
    const sorted = [...middles].map((middle) => ({ middle, away: Math.abs(middle - centre) })).filter(({ away }) => away <= reach).sort((a, b) => a.away - b.away || a.middle - b.middle);
    for (const { middle, away } of sorted) {
      if (away < 0.01) {
        hang([middle]);
        continue;
      }
      const other = sorted.find((one) => Math.abs(one.middle - (2 * centre - middle)) < 0.01)?.middle;
      if (other !== undefined && hang([middle, other])) continue;
      if (isLoneFine) hang([middle]);
    }
  }

  const faces = facesOf(dressed);
  // The front of each gate first: over the gate or in a pair beside it, and so on out.
  for (const { edge: [p, q], inward } of plan.gates) {
    const at: Point = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const face = faces.find((one) => dot(one.out, inward) < -0.999 && Math.abs(one.off - dot(at, one.out)) < 0.01);
    if (face) hangFrom(face, dot(at, face.along), 9, 0, 1.2, SHORTEST, false);
  }
  // Then the long walls, each hung all along or not at all, and a side here and there of a tower.
  for (const face of faces) {
    if (onFace.has(face)) continue;
    const spans = [Math.min(...face.walls.map(({ from }) => from)), Math.max(...face.walls.map(({ to }) => to))];
    const name = `${Math.round(Math.atan2(face.out[1], face.out[0]) * 100)} ${Math.round(face.off * 100)}`;
    const isLong = spans[1] - spans[0] > 3;
    if (chance(`banners ${name}`) > (isLong ? 0.6 : 0.3)) continue;
    hangFrom(face, (spans[0] + spans[1]) / 2, Infinity, houseFor(chance, `banners ${name}`, 0.3), isLong ? 1.2 : 0.6, isLong ? SHORTEST : metres(4), true);
  }
  return hung;
}

// What hangs overhead, indoors.

/** Banners down the middle of rooms two storeys high or more, their feet well over anyone's head. */
function hangOverhead({ plan, storeys, lamps, wideCeilings }: Hangable, chance: Chance): HungCloth[] {
  return plan.rooms.flatMap((room) => {
    if (room.openToSky || room.kind === 'stairTower' || room.kind === 'straightStair' || room.kind === 'stairwell' || room.cells.length < 2) return [];
    // Up a bell tower one looks at its bells.
    if (room.rises) return [];
    const own = lamps.filter((lamp) => lamp.room === room.id && lamp.kind === 'Chandelier');
    // All the banners of a room face one way: along one of the lines its cells run in.
    const facing = chance(`overhead way ${room.id}`) < 0.5 ? Math.PI / 4 : -Math.PI / 4;
    const hung: HungCloth[] = [];
    for (const id of room.cells) {
      const { cell, centre } = storeys.cells.get(id)!;
      const top = storeys.topFloorOf(room, id);
      if (top === room.floor || cell.shape === 'joining' || cell.shape === 'diamond' || id === plan.crown.cell || hung.length >= MOST_OVERHEAD) continue;
      if (isUnderChains(storeys, room.id, id) || isBeforeSpit(storeys, room.id, id)) continue;
      if (own.some(({ at }) => Math.hypot(at[0] - centre[0], at[1] - centre[1]) < 1.2)) continue;
      if (plan.walkways.some(({ over, sides }) => over === room.id && sides.some((side) => side.cell === id))) continue;
      if (hung.some(({ at }) => Math.hypot(at[0] - centre[0], at[1] - centre[1]) < BANNERS_APART)) continue;
      // From under the boss of a vault, or a timber ceiling's beams.
      const [cords, ceiling] = [metres(0.3), wideCeilings.get(`${room.id} ${id}`) ?? (top - 1) * FLOOR + 1.7];
      const fit = fitBanner({ width: 0.6, height: Math.min(LONGEST, ceiling - cords - (room.floor - 1) * FLOOR - OVER_FLOOR) });
      if (!fit) continue;
      hung.push({ room: room.id, at: [...centre, ceiling], facing, ...fit, cords, house: houseFor(chance, `overhead ${id}`, 0.35) });
    }
    return hung;
  });
}
