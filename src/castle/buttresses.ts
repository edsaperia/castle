// Buttresses against the castle's outside walls, and flying buttresses to walk under (docs/BUTTRESSES.md). First where they
// stand, as plain data worked out from the walls that are there, and then their stone.
import type { ButtressChoice } from '../recipe/recipe';
import type { Point } from '../grid/grid';
import { doorFootprint, OUTDOORS } from './doors';
import type { Building } from './feature';
import { overlaps, strip } from './footprint';
import { FLOOR, FOOTING, HALF_WALL, LEDGE } from './measures';
import type { MeshMaker, Place } from './meshData';
import { outerWalls, type OuterWall } from './outerWalls';
import { isBuilt, isRoom, pointKey } from './storeys';
import { isBeforeClimb } from './climbWindow';
import { isBeforeLedge } from './ledges';
import { isBeforeRopeway } from './ropeway';
import { alongWalkways } from './walkways';
import { isLanding } from './wells';

/** What a buttress stands on, or what a flying one is carried over. */
export type ButtressPlace = 'land' | 'court' | 'walk' | 'bridge' | 'roof';

/** A buttress against a wall, where two of its bays meet. */
export interface Buttress {
  /** On the middle of the wall, in plan, and the way out from it. */
  at: Point;
  out: Point;
  place: ButtressPlace;
  /** The height of what it stands on, and of its own top. */
  foot: number;
  top: number;
  /** How far it stands out from the wall's face, stage by stage from the bottom up. */
  stages: readonly number[];
  /** It goes on up past the battlements, to a pinnacle. */
  hasPinnacle: boolean;
}

/** An arch from a tall wall over open space to a pier. */
export interface Flyer {
  /** Where its underside leaves the pier, and where its top meets the wall. */
  springing: number;
  head: number;
}

export interface FlyingButtress {
  at: Point;
  out: Point;
  place: ButtressPlace;
  /** From the middle of the wall to the corner that its pier stands at. */
  span: number;
  /** The height of what one walks on under it. */
  deck: number;
  flyers: readonly Flyer[];
  /**
   * What it comes down to: a pier `against` a lower wall's outside, which starts at `foot`; one that stands `free` in a
   * court; or one `on` the side of a bridge, whose own pier carries it.
   */
  pier: { kind: 'against' | 'free' | 'on'; foot: number; top: number };
}

export interface Buttresses { plain: readonly Buttress[]; flying: readonly FlyingButtress[] }

/** How wide they are, and how wide a flying buttress's arch is. */
export const BUTTRESS_WIDTH = 0.26;
export const FLYER_WIDTH = 0.18;
/** How far out from the wall's face the stages of a buttress stand, from the bottom up, and the lowest of one where people pass in a space one cell wide. */
const REACH = { low: 0.42, high: 0.2, inNarrows: 0.24 };
/** Left between a buttress and what stands in the open, such as railings, for the player to pass (0.25 wide). */
const PASSING = 0.32;
/** A flying buttress's pier: from its corner to its near side and its far side, against a wall and standing free, and half its width. The round post where low walls end, 0.15 in radius, is inside it. */
export const PIER_SIDES = { against: [-0.17, 0.42], free: [-0.21, 0.21], on: [-0.17, 0.26] } as const;
export const PIER_HALF = 0.16;
/** An arch leaves its pier this high over the deck, well over the player's head (0.875), and at least this high over a roof. */
const SPRINGING = 1.15;
const OVER_ROOF = 0.45;
/** From its springing to its top at the wall, and how thick it is there. */
const RISE = 1.8;
const THICK = 0.3;
/** A second arch over the first, against the tallest walls. */
const SECOND = 1.9;
/** Of a pinnacle: from the top of its pier to its point. */
const PINNACLE_HIGH = 1;
/** Past the battlements before the pinnacle starts. */
const PAST_BATTLEMENTS = 0.72;
/** Room left under a wall's ledge, and under a balcony's brackets. */
const UNDER_TOP = { ledge: LEDGE.deep + 0.08, other: 0.65 };

/**
 * The shares of the runs of wall that have them, by what they stand on: `tall` is three storeys and more. Every run that
 * is like another, as a symmetry's images are, goes the same way.
 */
const SHARES: Record<Exclude<ButtressChoice, 'none'>, { flying: Record<ButtressPlace, number>; plain: Record<ButtressPlace, number>; tall: number; pinnacles: number; second: number }> = {
  some: { flying: { land: 0, court: 0.4, walk: 0.65, bridge: 0.7, roof: 0.6 }, plain: { land: 0.35, court: 0.25, walk: 0.3, bridge: 0, roof: 0.4 }, tall: 0.6, pinnacles: 0.4, second: 0.6 },
  many: { flying: { land: 0, court: 0.85, walk: 1, bridge: 1, roof: 1 }, plain: { land: 0.85, court: 0.6, walk: 0.6, bridge: 0, roof: 0.85 }, tall: 1, pinnacles: 0.5, second: 0.8 },
};

/** The storeys of one line up a wall where two straight bays meet, one over another. `left` ends there and `right` begins there. */
interface Joint { at: Point; out: Point; along: Point; storeys: { left: OuterWall; right: OuterWall }[]; place: ButtressPlace }

const move = ([x, y]: Point, [dx, dy]: Point, by: number): Point => [x + dx * by, y + dy * by];
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1];
const wayKey = ([x, y]: Point) => `${Math.round(x * 100)},${Math.round(y * 100)}`;
const jointKey = (at: Point, out: Point) => `${pointKey(at)} ${wayKey(out)}`;

/** Every place for a buttress: the parts of each line up a wall that are bare from something to stand on up to a top. */
function jointsOf(castle: Building): Joint[] {
  const { storeys, roofs, plan } = castle;
  const { isByStair } = alongWalkways(plan);
  const walls = [...outerWalls(castle).values()].filter(({ length }) => length > 1.5);
  const starting = new Map(walls.map((wall) => [`${wall.floor} ${jointKey(wall.from, wall.out)}`, wall]));
  const lines = new Map<string, Joint['storeys']>();
  const hasSpace = (left: OuterWall, right: OuterWall) =>
    left.holes.every(({ to }) => left.length - to > BUTTRESS_WIDTH / 2) && right.holes.every(({ from }) => from > BUTTRESS_WIDTH / 2);
  for (const left of walls) {
    const right = starting.get(`${left.floor} ${jointKey(left.to, left.out)}`);
    if (!right || !hasSpace(left, right)) continue;
    const key = jointKey(left.to, left.out);
    lines.set(key, [...(lines.get(key) ?? []), { left, right }]);
  }
  /** What there is to stand on at the foot of a storey, if it is the same on both sides. */
  const placeOf = ({ left, right }: Joint['storeys'][number]): ButtressPlace | undefined => {
    const { floor } = left;
    const [one, other] = [left, right].map(({ cell }): ButtressPlace | undefined => {
      const here = storeys.at(floor, cell);
      if (storeys.isOverChannel(cell) && floor === 1) return undefined;
      if (isRoom(here)) return isLanding(plan, floor, cell) ? undefined : ({ courtyard: 'court', wallWalk: 'walk', bridge: 'bridge' } as const)[here.kind as string];
      if (here !== undefined) return undefined;
      return floor === 1 ? 'land' : roofs.get(`${floor} ${cell}`)?.kind === 'pitched' ? 'roof' : undefined;
    });
    return one === other ? one : undefined;
  };
  const joints: Joint[] = [];
  for (const line of lines.values()) {
    line.sort((a, b) => a.left.floor - b.left.floor);
    let from = 0;
    line.forEach((one, i) => {
      const next = line[i + 1];
      if (next && next.left.floor === one.left.floor + 1 && Math.max(next.left.low, next.right.low) < one.left.high + 0.01) return;
      const part = line.slice(from, i + 1);
      from = i + 1;
      const place = placeOf(part[0]);
      const { left, right } = part[0];
      // Something stands before a wall that is covered with no roof there: a gatehouse or a porch.
      // Beside an outside stair the way past is none too wide.
      if (place === 'court' && [left, right].some(({ cell }) => isByStair(storeys, cell))) return;
      if (!place || place !== 'roof' && Math.max(left.low, right.low) > (left.floor - 1) * FLOOR + 0.01) return;
      joints.push({ at: left.to, out: left.out, along: left.along, storeys: part, place });
    });
  }
  return joints;
}

/** Joints side by side on one straight wall, that begin and end at the same floors. */
function runsOf(joints: readonly Joint[]): Joint[][] {
  const like = new Map<string, Joint[]>();
  for (const joint of joints) {
    const { at, out, storeys, place } = joint;
    const key = `${wayKey(out)} ${Math.round(dot(at, out) * 100)} ${place} ${storeys[0].left.floor} ${storeys.length}`;
    like.set(key, [...(like.get(key) ?? []), joint]);
  }
  return [...like.values()].flatMap((line) => {
    line.sort((a, b) => dot(a.at, a.along) - dot(b.at, b.along));
    const runs: Joint[][] = [];
    line.forEach((joint, i) => {
      if (i > 0 && dot(joint.at, joint.along) - dot(line[i - 1].at, joint.along) < 1.8) runs.at(-1)!.push(joint);
      else runs.push([joint]);
    });
    return runs;
  });
}

/** What a run of wall has in common with its images in any symmetry about the castle's middle. */
function likeness(run: readonly Joint[]): string {
  const [first, last] = [run[0].at, run.at(-1)!.at];
  const middle: Point = [(first[0] + last[0]) / 2, (first[1] + last[1]) / 2];
  return `${run[0].place} ${run[0].storeys[0].left.floor} ${run[0].storeys.length} ${run.length} ${Math.hypot(...middle).toFixed(1)} ${Math.abs(dot(middle, run[0].out)).toFixed(1)}`;
}

const NONE: Buttresses = { plain: [], flying: [] };

export function placeButtresses(castle: Building): Buttresses {
  const { plan, storeys, chance, roofs, undersideAt, made, climbTo, ledges, ropeway } = castle;
  if (plan.recipe.buttresses === 'none') return NONE;
  const shares = SHARES[plan.recipe.buttresses];
  const joints = jointsOf(castle);
  const jointAt = new Map(joints.map((joint) => [`${joint.storeys.at(-1)!.left.floor} ${jointKey(joint.at, joint.out)}`, joint]));

  // What stands in the open already: door leaves, railings, those of light wells too, and torches.
  const inTheWay = [...made.doors.pieces, ...made.railings.pieces, ...made['light wells'].pieces].filter(({ room }) => room === OUTDOORS).flatMap((piece) => {
    const covered = doorFootprint(piece);
    return covered ? [{ covered: { ...covered, long: covered.long + PASSING, wide: covered.wide + PASSING }, foot: piece.at[2] }] : [];
  });
  const lamps = made.lamps.filter(({ room }) => room === null);
  const isClear = (from: Point, to: Point, low: number, high: number) => {
    const own = strip(from, to, PIER_HALF + 0.01);
    // Nor on the wall that a heist's climber goes up, nor before it; nor in the way along a ledge.
    return !(climbTo && isBeforeClimb(climbTo, from, to, low, high)) && !ledges.some((ledge) => isBeforeLedge(ledge, from, to, low, high)) && !(ropeway && isBeforeRopeway(ropeway, from, to, low, high)) && !inTheWay.some(({ covered, foot }) => foot > low - FLOOR && foot < high && overlaps(own, covered))
      && !lamps.some(({ at: [x, y, z] }) => z > low - 0.2 && z < high + 0.6 && overlaps(own, { at: [x, y], run: [1, 0], long: 0.16, wide: 0.16 }));
  };

  /** Whether the open space before a wall is only one cell wide. */
  const isNarrow = ({ at, out, along, storeys: [{ left: { floor, cell } }], place }: Joint) => place !== 'land' && place !== 'roof'
    && [-0.35, 0.35].some((aside) => storeys.at(floor, storeys.cellAt(...move(move(at, out, 2.06), along, aside))) !== storeys.at(floor, cell));

  /** One from this joint, if it has something to cross and a place for its pier. */
  const flyingFrom = ({ at, out, storeys: own, place }: Joint, hasSecond: boolean): FlyingButtress | undefined => {
    const { floor, cell } = own[0].left;
    const other = own[0].right.cell;
    const between = storeys.cells.get(cell)!.sides.find(({ from, to, beyond }) => beyond === other && [from, to].some((p) => pointKey(p) === pointKey(at)));
    // Not over a low wall from one walk to another, where nobody could go under.
    if (!between || between.length < 1.5 || storeys.standing(floor, cell, between).kind !== 'clear') return undefined;
    const corner = pointKey(between.from) === pointKey(at) ? between.to : between.from;
    const deck = (floor - 1) * FLOOR;
    const last = own.at(-1)!.left;
    /** How high a roof there is at a corner. */
    const roofAt = (corner: Point) => Math.max(0, ...[cell, other].map((id) => roofs.get(`${floor} ${id}`)?.rim[storeys.cells.get(id)!.sides.findIndex(({ from }) => pointKey(from) === pointKey(corner))] ?? 0));
    // The arch goes up steeply from its pier, and a roof rises straight to the wall.
    const first = deck + Math.max(SPRINGING, roofAt(corner) + OVER_ROOF, roofAt(at) + OVER_ROOF - (RISE - THICK));
    const highest = last.high - (last.isTop ? UNDER_TOP.ledge : UNDER_TOP.other);
    const flyers = [first, ...(hasSecond ? [first + SECOND] : [])].map((springing): Flyer => ({ springing, head: springing + RISE })).filter(({ head }) => head <= highest);
    if (flyers.length === 0) return undefined;
    const top = flyers.at(-1)!.springing + RISE * 0.7 + 0.1;
    const span = Math.hypot(corner[0] - at[0], corner[1] - at[1]);
    if (!isClear(at, move(corner, out, 0.45), deck, top)) return undefined;

    // Beyond the corner there is open air, as high as the pier and its pinnacle.
    const beyond = [-0.35, 0.35].map((aside) => storeys.cellAt(...move(move(corner, out, 0.35), own[0].left.along, aside)));
    const isOpen = (up: number, id: string | undefined) => !isBuilt(storeys.at(up, id)) && !undersideAt(up, id);
    for (let up = floor; up <= Math.ceil((top + PINNACLE_HIGH) / FLOOR); up++) if (beyond.some((id) => !isOpen(up, id) || up > floor && storeys.at(up, id) !== undefined)) return undefined;
    const pier = (kind: FlyingButtress['pier']['kind'], foot: number): FlyingButtress => ({ at, out, place, span, deck, flyers, pier: { kind, foot, top } });
    if (floor === 1) {
      const court = storeys.at(1, cell);
      // The whole of its pier stands in the same court.
      return place === 'court' && beyond.every((id) => storeys.at(1, id) === court && !storeys.isOverChannel(id)) ? pier('free', 0) : undefined;
    }
    const isCarried = [cell, other].map((id) => isBuilt(storeys.at(floor - 1, id)));
    if (isCarried.every(Boolean)) {
      // On up from a buttress against the outside of what is under it.
      const under = jointAt.get(`${floor - 1} ${jointKey(corner, out)}`);
      if (!under || beyond.some((id) => storeys.at(floor, id) !== undefined)) return undefined;
      const foot = (under.storeys[0].left.floor - 1) * FLOOR;
      return isClear(corner, move(corner, out, 0.6), foot, deck) ? pier('against', foot) : undefined;
    }
    if (place !== 'bridge' || isCarried.some(Boolean) || [cell, other].some((id) => undersideAt(floor - 1, id)) || beyond.some((id) => storeys.at(floor, id) !== undefined || storeys.at(floor - 1, id) !== undefined)) return undefined;
    return pier('on', deck);
  };

  const [plain, flying] = [[] as Buttress[], [] as FlyingButtress[]];
  const used = new Set<Joint>();
  const runs = runsOf(joints);
  for (const run of runs) {
    const { place, storeys: own } = run[0];
    const name = likeness(run);
    if (own.length < 2 || chance(`flying buttresses ${name}`) >= shares.flying[place]) continue;
    const hasSecond = own.length > 2 && chance(`second flying buttresses ${name}`) < shares.second;
    for (const joint of run) {
      const made = flyingFrom(joint, hasSecond);
      if (!made) continue;
      flying.push(made);
      used.add(joint);
      if (made.pier.kind === 'against') used.add(jointAt.get(`${joint.storeys[0].left.floor - 1} ${jointKey(move(joint.at, joint.out, made.span), joint.out)}`)!);
    }
  }
  for (const run of runs) {
    const { place, storeys: own } = run[0];
    const name = likeness(run);
    if (own.length < 2 && place !== 'court' || chance(`buttresses ${name}`) >= Math.max(shares.plain[place], own.length > 2 && place !== 'bridge' ? shares.tall : 0)) continue;
    const { isTop, high } = own.at(-1)!.left;
    const hasPinnacle = isTop && own.length > 1 && chance(`pinnacled buttresses ${name}`) < shares.pinnacles;
    const foot = (own[0].left.floor - 1) * FLOOR;
    const top = hasPinnacle ? high + PAST_BATTLEMENTS : high - (isTop ? UNDER_TOP.ledge : UNDER_TOP.other);
    const count = Math.min(3, own.length);
    for (const joint of run) {
      const { at, out } = joint;
      const low = isNarrow(joint) ? REACH.inNarrows : REACH.low;
      const stages = Array.from({ length: count }, (_, i) => (count === 1 ? (low + REACH.high) / 2 : low + ((REACH.high - low) * i) / (count - 1)));
      if (used.has(joint) || !isClear(at, move(at, out, HALF_WALL + low + 0.05), foot, top)) continue;
      // Its pinnacle has nothing over it.
      if (hasPinnacle && joint.storeys.at(-1)!.right.isTop !== isTop) continue;
      plain.push({ at, out, place, foot, top, stages, hasPinnacle });
    }
  }
  return { plain, flying };
}

/** What of them stands up in the air where flags fly: each from one place in plan to another, between two heights. */
export const standingUp = ({ plain, flying }: Buttresses): { from: Point; to: Point; low: number; high: number }[] => [
  ...plain.map(({ at, out, foot, top, stages, hasPinnacle }) => ({ from: at, to: move(at, out, HALF_WALL + stages[0]), low: foot, high: top + (hasPinnacle ? PINNACLE_HIGH : 0) })),
  ...flying.map(({ at, out, span, flyers, pier: { kind, top } }) => ({ from: at, to: move(at, out, span + PIER_SIDES[kind][1]), low: flyers[0].springing, high: top + PINNACLE_HIGH })),
];

// Their stone.

/** Places by how far out from the wall, how far aside, and how high. */
type Frame = (out: number, aside: number, height: number) => Place;
const frameOf = ([x, y]: Point, [ox, oy]: Point): Frame => (out, aside, height) => [x + ox * out - oy * aside, y + oy * out + ox * aside, height];

const STONE = 'Carved stone' as const;

/** The two sides of something of one thickness, over an outline as [out, height] that runs anticlockwise with out to the right. */
function flanks(maker: MeshMaker, at: Frame, half: number, outline: readonly (readonly [number, number])[]) {
  maker.face(STONE, outline.map(([out, height]) => at(out, -half, height)));
  maker.face(STONE, [...outline].reverse().map(([out, height]) => at(out, half, height)));
}

/** A face across from one side to the other, along a line of the outline taken the same way round. */
const across = (maker: MeshMaker, at: Frame, half: number, [o0, z0]: readonly [number, number], [o1, z1]: readonly [number, number]) =>
  maker.face(STONE, [at(o0, -half, z0), at(o0, half, z0), at(o1, half, z1), at(o1, -half, z1)]);

/** An upright block, closed at the top and underneath if asked. */
function block(maker: MeshMaker, at: Frame, [near, far]: readonly [number, number], half: number, low: number, high: number, { back = true, top = true, under = false } = {}) {
  flanks(maker, at, half, [[near, low], [far, low], [far, high], [near, high]]);
  across(maker, at, half, [far, low], [far, high]);
  if (back) across(maker, at, half, [near, high], [near, low]);
  if (top) across(maker, at, half, [far, high], [near, high]);
  if (under) across(maker, at, half, [near, low], [far, low]);
}

/** A square stone point on a moulded cap, square to the wall. */
function pinnacleOn(maker: MeshMaker, at: Frame, middle: number, half: number, base: number) {
  block(maker, at, [middle - half - 0.035, middle + half + 0.035], half + 0.035, base, base + 0.07, { under: true });
  const foot = base + 0.07;
  const ring = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => at(middle + a * half, b * half, foot));
  const point = at(middle, 0, base + PINNACLE_HIGH);
  ring.forEach((p, i) => maker.face(STONE, [p, ring[(i + 1) % 4], point]));
}

/** What stands on a roof goes this far into it. */
const ON_ROOF = 0.02;

/** The stages of a buttress from its foot up, each set back over a sloping ledge, from just inside the wall's face. `footing` is how far it goes on down. */
function stagesUp(maker: MeshMaker, at: Frame, half: number, reaches: readonly number[], foot: number, top: number, footing: number, endsIn: 'slope' | 'flat') {
  const back = HALF_WALL - 0.02;
  const low = foot - footing;
  const plinth = foot + 0.24;
  block(maker, at, [back, HALF_WALL + reaches[0] + 0.05], half + 0.04, low, plinth, { back: false });
  const each = (top - plinth) / reaches.length;
  reaches.forEach((reach, i) => {
    const [far, from, to] = [HALF_WALL + reach, plinth + each * i, plinth + each * (i + 1)];
    const isLast = i === reaches.length - 1;
    const next = isLast ? (endsIn === 'flat' ? far : back) : HALF_WALL + reaches[i + 1];
    const slope = Math.min(each * 0.6, (far - next) * 1.5);
    flanks(maker, at, half, slope > 0 ? [[back, from], [far, from], [far, to - slope], [next, to], ...(next > back ? [[back, to] as const] : [])] : [[back, from], [far, from], [far, to], [back, to]]);
    across(maker, at, half, [far, from], [far, to - slope]);
    if (slope > 0) across(maker, at, half, [far, to - slope], [next, to]);
    if (isLast && endsIn === 'flat') across(maker, at, half, [far, to], [back, to]);
  });
}

const STEPS = 8;

/** Half an arch: its underside a quarter of an ellipse, upright at the pier and level at the wall, and its top a straight slope with a coping. */
function flyerStone(maker: MeshMaker, at: Frame, far: number, { springing, head }: Flyer) {
  const near = HALF_WALL - 0.02;
  const rise = head - THICK - springing;
  const topAt = (share: number) => springing + (head - springing) * (0.7 + 0.3 * share);
  // Close together by the pier, where it is steepest.
  const line = Array.from({ length: STEPS + 1 }, (_, i) => {
    const turn = (i / STEPS) * (Math.PI / 2);
    const share = 1 - Math.cos(turn);
    return { out: far + (near - far) * share, under: springing + rise * Math.sin(turn), top: topAt(share) };
  });
  const half = FLYER_WIDTH / 2;
  line.slice(1).forEach((b, i) => {
    const a = line[i];
    flanks(maker, at, half, [[b.out, b.under], [a.out, a.under], [a.out, a.top], [b.out, b.top]]);
    across(maker, at, half, [b.out, b.under], [a.out, a.under]);
  });
  const [low, high] = [topAt(0), topAt(1)];
  const wide = half + 0.035;
  flanks(maker, at, wide, [[near, high - 0.03], [far, low - 0.03], [far, low + 0.05], [near, high + 0.05]]);
  across(maker, at, wide, [far, low + 0.05], [near, high + 0.05]);
  across(maker, at, wide, [near, high - 0.03], [far, low - 0.03]);
}

export function buildButtress(maker: MeshMaker, { at: [x, y], out, place, foot, top, stages, hasPinnacle }: Buttress, footing = FOOTING) {
  const at = frameOf([x, y], out);
  stagesUp(maker, at, BUTTRESS_WIDTH / 2, stages, foot, top, foot === 0 && place !== 'roof' ? footing : ON_ROOF, hasPinnacle ? 'flat' : 'slope');
  if (hasPinnacle) pinnacleOn(maker, at, HALF_WALL + stages.at(-1)! / 2 - 0.01, stages.at(-1)! / 2 + 0.01, top);
}

export function buildFlyingButtress(maker: MeshMaker, { at: [x, y], out, span, deck, flyers, pier: { kind, foot, top } }: FlyingButtress, footing = FOOTING) {
  const at = frameOf([x, y], out);
  const [near, far] = PIER_SIDES[kind].map((side) => span + side);
  const half = PIER_HALF;
  for (const flyer of flyers) flyerStone(maker, at, near + 0.01, flyer);
  if (kind === 'free') {
    block(maker, at, [near - 0.05, far + 0.05], half + 0.05, -footing, 0.3);
    block(maker, at, [near, far], half, 0.3, top, { top: false });
  } else {
    // Up past the battlements or the parapet, on both sides of it.
    const under = kind === 'on' ? deck - 0.02 : deck;
    block(maker, at, [near, far], half, under, top, { top: false });
    if (kind === 'on') {
      // A corbel, down to the bridge's own pier.
      const outline = [[span, deck - 0.6], [far, deck - 0.02], [span, deck - 0.02]] as const;
      flanks(maker, at, half, outline);
      across(maker, at, half, outline[0], outline[1]);
    } else {
      const reach = PIER_SIDES.against[1] - HALF_WALL;
      const storeys = Math.max(1, Math.min(2, Math.round((deck - foot) / FLOOR)));
      stagesUp(maker, frameOf([x + out[0] * span, y + out[1] * span], out), half, Array.from({ length: storeys }, (_, i) => reach + 0.1 * (storeys - 1 - i)), foot, deck, foot === 0 ? footing : ON_ROOF, 'flat');
    }
  }
  pinnacleOn(maker, at, (near + far) / 2, half - 0.01, top);
}
