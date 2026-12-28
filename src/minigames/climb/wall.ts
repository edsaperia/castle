// A wall to climb, found on any castle: a stretch of its outside wall with the wall-walk along its top, laid out flat. A
// place on it is `u` along it, to the right as one faces it, and `v` up, both in grid units; `at` gives it back in the
// drawing's coordinates. What stands on the wall (windows, ledges, buttresses) is found by trying the castle's own stone,
// so nothing here has to know how the wall was built.
import { direction, distance, leftOf } from '../../architecture/plan';
import type { ClimbWindow } from '../../castle/climbWindow';
import { pointKey, isRoom, type Storeys } from '../../castle/storeys';
import type { Point } from '../../grid/grid';
import type { Level } from '../../player/level';
import { fits } from '../../play/body';
import { metres } from '../../scale';

/** One straight piece of the wall, from `start` along it. `from` is its left end as one faces it, on the wall's face. */
interface Piece { start: number; length: number; from: Point; right: Point; out: Point }

export interface Place { x: number; y: number; z: number }

/** A low place in the battlements, with room to stand behind it; or an open window's sill. */
export interface Top {
  /** Along the wall, and the height of the battlements there. */
  readonly u: number;
  readonly v: number;
  /** Where the feet are then, on the walk or in the room, and the yaw, going on inwards. */
  readonly arrival: Place & { readonly yaw: number };
}

export interface ClimbWall {
  readonly pieces: readonly Piece[];
  readonly width: number;
  /** The height of the ground, or the water, before it: the lowest a climb can start. */
  readonly foot: number;
  /** How far out from it the air is free. */
  readonly air: number;
  /** Where the camera is before it: so far out, and turned so far along the wall, in radians, more than 0 to look to the right. Undefined for straight at it from no further than the usual. */
  readonly seenFrom?: { readonly out: number; readonly slant: number };
  /** The height of the walk along its top, or of the sill that is climbed to. */
  readonly walk: number;
  /** What it is climbed to: the battlements all along its top, or one open window. */
  readonly goal: 'battlements' | 'window';
  /** Where a climb can come over the top. */
  readonly tops: readonly Top[];
  /** How far the stone stands out from the wall's face, in squares of `SQUARE`, from the foot up and from the left: rows of columns. A hole is less than 0. */
  readonly proud: readonly (readonly number[])[];
}

export const SQUARE = metres(0.25);
/** Narrower than this, and there is no choice of way up. */
const NARROWEST = metres(6);
const WIDEST = metres(14);
/** A corner sharper than this hides what is round it. */
const SHARPEST = (50 * Math.PI) / 180;
/** The free air wanted before the wall, for the camera, and the least that will do. */
const AIR = metres(5.6);
const LEAST_AIR = metres(3.6);
/** What stands out or in by more than this is not bare wall. */
const UNEVEN = metres(0.09);
/** A buttress further out than this cannot be got round. */
const FURTHEST_OUT = metres(1);
/** Round a corner the way out turns smoothly, over so much of the wall to each side. */
const ROUNDING = metres(0.6);
/** A body is this wide to each side, beside a buttress. */
const BESIDE = metres(0.4);
/** Holds keep so far from what hangs on the wall. */
const SPARE = metres(0.12);

const turnBetween = ([ax, ay]: Point, [bx, by]: Point) => Math.atan2(ax * by - ay * bx, ax * bx + ay * by);

interface Stretch {
  left: Point; right: Point; length: number; way: Point; out: Point;
  /** How many storeys of plain wall are under its walk. */
  storeys: number;
}

/** Every straight piece of outside wall, plain wall with a wall-walk on top, by its left end as one faces it. */
function stretches(storeys: Storeys): Stretch[] {
  const found: Stretch[] = [];
  for (const cell of storeys.cells.values()) {
    if (storeys.isInside(cell.id) || storeys.isOverChannel(cell.id)) continue;
    for (const side of cell.sides) {
      let high = 0;
      while (storeys.at(high + 1, side.beyond) === 'solid') high++;
      const top = storeys.at(high + 1, side.beyond);
      if (high === 0 || !isRoom(top) || top.kind !== 'wallWalk') continue;
      const isPlain = Array.from({ length: high }, (_, i) => i + 1).every((floor) => {
        const stand = storeys.standing(floor, cell.id, side);
        return storeys.at(floor, cell.id) === undefined && stand.kind === 'wall' && !stand.opening;
      });
      if (!isPlain) continue;
      // Going round the open cell its inside is on the left, so facing the wall, left and right are the other way about.
      const way = direction(side.to, side.from);
      found.push({ left: side.to, right: side.from, length: side.length, way, out: leftOf([-way[0], -way[1]]), storeys: high });
    }
  }
  return found;
}

/** Runs of them joined end to end, with no corner too sharp to see round. */
function runs(all: readonly Stretch[]): Stretch[][] {
  const next = new Map<Stretch, Stretch>();
  const taken = new Set<Stretch>();
  const byLeft = new Map<string, Stretch[]>();
  for (const one of all) byLeft.set(pointKey(one.left), [...(byLeft.get(pointKey(one.left)) ?? []), one]);
  for (const one of all) {
    const [best] = (byLeft.get(pointKey(one.right)) ?? []).filter((other) => !taken.has(other) && other.storeys === one.storeys && Math.abs(turnBetween(one.way, other.way)) <= SHARPEST)
      .sort((a, b) => Math.abs(turnBetween(one.way, a.way)) - Math.abs(turnBetween(one.way, b.way)));
    if (!best) continue;
    next.set(one, best);
    taken.add(best);
  }
  return all.filter((one) => !taken.has(one)).map((first) => {
    const run = [first];
    for (let last = next.get(first); last && !run.includes(last); last = next.get(last)) run.push(last);
    return run;
  });
}

/** The way out of the wall at a place along it, turned smoothly round corners, and the place itself in plan, on its face. */
function faceAt(pieces: readonly Piece[], u: number): { at: Point; out: Point } {
  let i = pieces.length - 1;
  while (i > 0 && pieces[i].start > u) i--;
  const { start, length, from, right, out } = pieces[i];
  const s = u - start;
  const at: Point = [from[0] + right[0] * s, from[1] + right[1] * s];
  const toLeft = i > 0 && s < ROUNDING ? pieces[i - 1] : undefined;
  const toRight = i < pieces.length - 1 && length - s < ROUNDING ? pieces[i + 1] : undefined;
  let [x, y] = out;
  for (const [other, far] of [[toLeft, s], [toRight, length - s]] as const) {
    if (!other) continue;
    const share = 0.5 * (1 - Math.max(0, far) / ROUNDING);
    x += (other.out[0] - out[0]) * share;
    y += (other.out[1] - out[1]) * share;
  }
  const size = Math.hypot(x, y);
  return { at, out: [x / size, y / size] };
}

/** A place `off` out from the wall's face, and the yaw of one who faces the wall there. */
export function placeOn(wall: Pick<ClimbWall, 'pieces'>, u: number, v: number, off: number): Place & { yaw: number } {
  const { at: [x, y], out } = faceAt(wall.pieces, u);
  return { x: x + out[0] * off, y: v, z: -(y + out[1] * off), yaw: Math.atan2(out[0], -out[1]) };
}

const squareAt = ({ proud, foot }: Pick<ClimbWall, 'proud' | 'foot'>, u: number, v: number): number | undefined =>
  proud[Math.floor((v - foot) / SQUARE)]?.[Math.floor(u / SQUARE)];

/** Whether the wall is bare all round a place, a reach of `round` each way. */
export function isBare(wall: Pick<ClimbWall, 'proud' | 'foot' | 'width'>, u: number, v: number, round = metres(0.3)): boolean {
  if (u < round || u > wall.width - round) return false;
  for (let du = -round; du <= round + 1e-9; du += round / 2) {
    for (let dv = -round; dv <= round + 1e-9; dv += round / 2) {
      if (!(Math.abs(squareAt(wall, u + du, v + dv) ?? Infinity) < UNEVEN)) return false;
    }
  }
  return true;
}

/** How far out a body has to be at a place to clear what stands out from the wall: it goes out and in smoothly beside a buttress. */
export function clearanceAt(wall: Pick<ClimbWall, 'proud' | 'foot'>, u: number, v: number): number {
  let out = 0;
  for (let i = -4; i <= 4; i++) {
    const far = Math.max(0, Math.abs(i) * SQUARE - BESIDE) / (4 * SQUARE - BESIDE);
    for (const below of [0, metres(0.7), metres(1.5)]) out = Math.max(out, (squareAt(wall, u + i * SQUARE, v - below) ?? 0) * (1 - far));
  }
  return out < UNEVEN ? 0 : out;
}

/** How far out the stone is at a place on a wall, beyond its face; undefined where there is none near. */
function proudAt(level: Level, pieces: readonly Piece[], u: number, v: number): number | undefined {
  const { at: [x, y], out } = faceAt(pieces, u);
  const from = metres(2.4);
  const hit = level.cast!(x + out[0] * from, v, -(y + out[1] * from), -out[0], 0, out[1], from + metres(1));
  return hit && from - hit.distance;
}

/** Something that hangs on a wall, such as a banner or a torch, which no hold goes on: the middle of its top in plan and its height there, how wide it is and how far down it goes. */
export interface Cover { readonly at: readonly [x: number, y: number, z: number]; readonly width: number; readonly height: number }

/** Where leaves are, by `leafKey`, in squares of 25 cm. */
export type Leaves = ReadonlySet<string>;
export const leafKey = (x: number, y: number, z: number): string => [x, y, z].map((value) => Math.round(value / metres(0.25))).join();
/** Whether anything grows at a place on the wall, or just out from it. */
const isGrown = (leaves: Leaves, { at: [x, y], out }: ReturnType<typeof faceAt>, v: number) =>
  leaves.size > 0 && [0, 0.12].some((off) => leaves.has(leafKey(x + out[0] * metres(off), y + out[1] * metres(off), v)));

/** Whether something hangs over a place on the wall. */
const isCovered = (covers: readonly Cover[], [x, y]: Point, v: number) =>
  covers.some(({ at: [cx, cy, top], width, height }) => Math.hypot(cx - x, cy - y) < width / 2 + SPARE && v < top + SPARE && v > top - height - SPARE);
/** Covers near enough to a stretch to be on it. */
const coversOn = (covers: readonly Cover[], { left, right }: Stretch) => {
  const [x, y] = [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2];
  return covers.filter(({ at, width }) => Math.hypot(at[0] - x, at[1] - y) < 0.9 + width / 2);
};

/** A window is climbed to over so much of its wall, at the most and at the least, and from so far over whatever is below. */
const RISE = metres(14);
const LEAST_RISE = metres(6.8);
const OVER_ROOFS = metres(0.6);
/** The free air wanted before a wall so high up, for a camera further off. */
const HIGH_AIR = metres(9);

/** A run of wall looked at closely; undefined if it cannot be climbed. `sill` is the height of the window it is climbed to, if it is to one, and `at` where along it that is. */
function survey(level: Level, run: readonly Stretch[], covers: readonly Cover[], leaves: Leaves, window?: { sill: number; at: number; floor: number; low: number }): ClimbWall | undefined {
  let start = 0;
  let pieces: Piece[] = run.map(({ left, length, way, out }) => {
    const piece = { start, length, from: left, right: way, out };
    start += length;
    return piece;
  });
  const width = start;
  const walk = window ? window.sill : run[0].storeys * 2;
  const lowest = window ? Math.max(window.sill - RISE, window.low) : 0;
  // The wall's face is half its thickness out from the plan's line: found where most of it is.
  const places = window ? [0.1, 0.25, 0.4, 0.55, 0.7, 0.85].map((share) => share * width) : pieces.map((piece) => piece.start + piece.length / 2);
  const depths = places.flatMap((u) => [0.2, 0.33, 0.6, 0.78].map((share) => lowest + share * (walk - lowest)).map((v) => proudAt(level, pieces, u, v) ?? 0)).sort((a, b) => a - b);
  const face = depths[depths.length >> 1];
  pieces = pieces.map((piece) => ({ ...piece, from: [piece.from[0] + piece.out[0] * face, piece.from[1] + piece.out[1] * face] }));

  // The ground before it: the highest, so that no part of the climb is in it.
  let foot = -Infinity;
  const most = window ? HIGH_AIR : AIR;
  let air = most;
  for (let u = metres(0.5); u < width; u += metres(1)) {
    const { x, z } = placeOn({ pieces }, u, 0, metres(1.4));
    foot = Math.max(foot, level.surfaceBelow(x, z, window ? walk : metres(3), metres(-60)) ?? metres(-1));
    // Air for the camera, at two heights.
    for (const v of [0.3, 0.85].map((share) => lowest + share * (walk - lowest))) {
      const near = FURTHEST_OUT + metres(0.2);
      const { x, y, z, yaw } = placeOn({ pieces }, u, v, near);
      const hit = level.cast!(x, y, z, Math.sin(yaw), 0, Math.cos(yaw), most);
      if (hit) air = Math.min(air, near + hit.distance);
    }
  }
  if (air < LEAST_AIR) return undefined;
  if (window) {
    foot = Math.max(foot + OVER_ROOFS, lowest);
    if (walk - foot < LEAST_RISE) return undefined;
  } else {
    if (foot > metres(2)) return undefined;
    foot = Math.max(foot, metres(-1));
  }

  const hung = run.flatMap((one) => coversOn(covers, one));
  const proud: number[][] = [];
  let bad = 0;
  for (let v = foot + SQUARE / 2; v < walk + metres(1.5); v += SQUARE) {
    const row: number[] = [];
    for (let u = SQUARE / 2; u < width; u += SQUARE) {
      const face = faceAt(pieces, u);
      const isHung = isCovered(hung, face.at, v) || isGrown(leaves, face, v);
      row.push(isHung ? -1 : Math.round((proudAt(level, pieces, u, v) ?? -1) * 1000) / 1000);
    }
    if (v > foot + metres(1) && v < walk && Math.max(...row) > FURTHEST_OUT) return undefined;
    if (v < walk) bad += row.filter((out) => Math.abs(out) >= UNEVEN).length / row.length;
    proud.push(row);
  }
  const share = (bad * SQUARE) / (walk - foot);
  if (share > 0.6) return undefined;

  if (window) {
    const top = topAt(level, pieces, window);
    return top && { pieces, width, foot, air, seenFrom: viewOfHeight(level, pieces, width, foot, walk), walk, goal: 'window', tops: [top], proud };
  }

  // Over the top where the battlements are low, with room to stand behind them.
  const tops: { -readonly [K in keyof Top]: Top[K] }[] = [];
  for (let u = metres(1.2); u <= width - metres(1.2); u += metres(0.1)) {
    let top = -Infinity;
    for (const du of [-0.15, 0, 0.15]) {
      for (const inwards of [0.1, 0.3, 0.5]) {
        const { x, z } = placeOn({ pieces }, u + metres(du), 0, metres(-inwards));
        top = Math.max(top, level.surfaceBelow(x, z, walk + metres(3), walk - 0.1) ?? walk);
      }
    }
    if (top > walk + metres(1.2)) continue;
    for (const inwards of [1, 1.3, 1.6]) {
      const { x, z, yaw } = placeOn({ pieces }, u, 0, metres(-inwards));
      const y = level.surfaceBelow(x, z, walk + metres(0.4), walk - metres(0.4));
      if (y === undefined || !fits(level, { x, y, z })) continue;
      // The middle of each low place.
      const last = tops.at(-1);
      if (last && u - last.u < metres(0.8)) last.u += metres(0.05);
      else tops.push({ u, v: top, arrival: { x, y, z, yaw } });
      break;
    }
  }
  if (!tops.length) return undefined;
  return { pieces, width, foot, air, walk, goal: 'battlements', tops, proud };
}

/** How far out the camera may be from a wall high up, the furthest first, and how far turned along it. */
const FROM_HIGH = { outs: [8.4, 7.4, 6.6, 5.8, 5, 4.2].map(metres), slants: [0.62, 0.46, 0.3, 0.15, 0] } as const;
/** The camera goes no nearer to the wall's ends than this, and so far over its top; and its line is tried so far apart along the wall, and up it. */
const GOES = { beside: metres(1), over: metres(1.4), along: metres(0.3), up: metres(0.9) } as const;
/** What a view along the wall is worth against being further out, in grid units for each radian and for each unit that is seen past the wall. */
const SEEN = { slant: 2.4, open: 0.12, furthest: metres(60) } as const;

/** The best place for the camera before a wall high up: well out, and looking along it, so that the ground far below is seen past it. */
function viewOfHeight(level: Level, pieces: readonly Piece[], width: number, foot: number, walk: number): NonNullable<ClimbWall['seenFrom']> {
  /** Whether nothing is between the wall and the camera, wherever along the wall and however high it goes: a tower beside it may be narrow. */
  const isClear = (seenFrom: NonNullable<ClimbWall['seenFrom']>) => {
    const { beside, along, up, over } = GOES;
    const [rows, columns] = [Math.ceil((walk + over - foot) / up), Math.ceil((width - beside * 2) / along)];
    for (let i = 0; i <= columns; i++) for (let k = 0; k <= rows; k++) {
      const [u, v] = [beside + ((width - beside * 2) * i) / columns, foot + ((walk + over - foot) * k) / rows];
      const from = placeOn({ pieces }, u, v, FURTHEST_OUT);
      const to = cameraAt({ pieces, seenFrom }, u, v);
      const [dx, dz] = [to.x - from.x, to.z - from.z];
      const far = Math.hypot(dx, dz);
      if (level.cast!(from.x, v, from.z, dx / far, 0, dz / far, far + metres(0.4))) return false;
    }
    return true;
  };
  let best: { out: number; slant: number; worth: number } | undefined;
  for (const size of FROM_HIGH.slants) for (const slant of size ? [size, -size] : [0]) for (const out of FROM_HIGH.outs) {
    let open = Infinity;
    for (const share of [0.15, 0.5, 0.85]) for (const v of [foot + 0.3, (foot + walk) / 2, walk + metres(0.5)]) {
      const from = placeOn({ pieces }, width * share, v, FURTHEST_OUT);
      const to = cameraAt({ pieces, seenFrom: { out, slant } }, width * share, v);
      const [dx, dz] = [to.x - from.x, to.z - from.z];
      const far = Math.hypot(dx, dz);
      if (level.cast!(from.x, v, from.z, dx / far, 0, dz / far, far + metres(0.4))) open = -Infinity;
      if (open === -Infinity) break;
      // Out past the wall, at the side of the picture that looks along it.
      const yaw = to.yaw - Math.sign(slant) * 0.5;
      const hit = level.cast!(to.x, v, to.z, -Math.sin(yaw), 0, -Math.cos(yaw), SEEN.furthest);
      open = Math.min(open, hit?.distance ?? SEEN.furthest);
    }
    if (open === -Infinity) continue;
    const worth = out + SEEN.slant * size + SEEN.open * open;
    // At three places first, which is quick, and then everywhere, where it would be the best.
    if (best && worth <= best.worth) break;
    if (!isClear({ out, slant })) continue;
    best = { out, slant, worth };
    break;
  }
  return best ? { out: best.out, slant: best.slant } : { out: LEAST_AIR - metres(0.4), slant: 0 };
}

/** The camera's place and yaw before a place on a wall, by `seenFrom`. */
export function cameraAt(wall: Pick<ClimbWall, 'pieces'> & { readonly seenFrom: NonNullable<ClimbWall['seenFrom']> }, u: number, v: number): Place & { yaw: number } {
  const { out, slant } = wall.seenFrom;
  const at = placeOn(wall, u, v, 0);
  // Round the place on the wall that it looks at. To look to the right it stands to the left, and is turned clockwise.
  const yaw = at.yaw - slant;
  return { x: at.x + Math.sin(yaw) * out, y: v, z: at.z + Math.cos(yaw) * out, yaw };
}

/** A leap off the sill goes so far in where it can: then there is room behind for the camera, and whoever climbed in is in the first picture. */
const LEAPS_IN = [3.1, 2.8, 2.5, 2.2] as const;

/** The sill of a window, and where one comes down inside: straight in from the first place where there is room to stand, as far as one leaps. */
function topAt(level: Level, pieces: readonly Piece[], { sill, at, floor }: { sill: number; at: number; floor: number }): Top | undefined {
  const standsAt = (inwards: number, aside: number) => {
    const { x, z, yaw } = placeOn({ pieces }, at + metres(aside), 0, -metres(inwards));
    const y = level.surfaceBelow(x, z, floor + metres(0.3), floor - metres(0.3));
    return y !== undefined && fits(level, { x, y, z }) ? { x, y, z, yaw } : undefined;
  };
  for (const inwards of [1.1, 1.4, 1.8, 2.2]) {
    for (const aside of [0, 0.35, -0.35, 0.7, -0.7]) {
      const first = standsAt(inwards, aside);
      if (!first) continue;
      // All the way there is free, a step at a time.
      const isFree = (far: number) => { for (let on = inwards; on < far; on += 0.15) if (!standsAt(on, aside)) return false; return true; };
      const further = LEAPS_IN.filter((far) => far > inwards && isFree(far)).map((far) => standsAt(far, aside)).find((one) => one && Math.abs(one.y - first.y) < metres(0.05));
      return { u: at, v: sill, arrival: further ?? first };
    }
  }
  return undefined;
}

/** The wall under a castle's open window (`src/castle/climbWindow.ts`), if it can be climbed. `sill` is the window's own height and `at` its middle in plan. */
export function wallUnder(level: Level, { wall: { from, to, low }, floor }: Pick<ClimbWindow, 'wall' | 'floor'>, sill: number, at: Point, { covers, leaves }: OnThem): ClimbWall | undefined {
  if (!level.cast) return undefined;
  const [length, way] = [distance(from, to), direction(from, to)];
  const [left, right] = [from, to];
  // Its inside is on the left as one goes along it, which is ahead of one who faces it.
  const [ix, iy] = leftOf(way);
  const along = (at[0] - left[0]) * way[0] + (at[1] - left[1]) * way[1];
  return survey(level, [{ left, right, length, way, out: [-ix, -iy], storeys: 0 }], covers, leaves, { sill, at: along, floor: (floor - 1) * 2, low });
}

/** Part of a run no wider than a climb wants. */
function cutTo(run: readonly Stretch[]): Stretch[][] {
  const cuts: Stretch[][] = [];
  run.forEach((_, i) => {
    let [end, width] = [i, 0];
    while (end < run.length && width + run[end].length <= WIDEST) width += run[end++].length;
    if (width >= NARROWEST) cuts.push(run.slice(i, end));
  });
  return cuts;
}

/** High, straight, wide and bare is best. */
const worth = (run: readonly Stretch[], covers: readonly Cover[]) => 3 * run[0].storeys
  + run.reduce((sum, one) => sum + one.length - 1.5 * coversOn(covers, one).filter(({ width }) => width > metres(1)).length, 0) - run.slice(1).reduce((sum, one, i) => sum + Math.abs(turnBetween(run[i].way, one.way)), 0) * 1.5;

/** What the walls must be clear of. */
export interface OnThem { readonly covers: readonly Cover[]; readonly leaves: Leaves }

/**
 * The walls of a castle that can be climbed, the highest, straightest, widest and barest first, no two of them sharing a part.
 * Always the same for the same castle. Each is looked at only when it is asked for, for that takes some milliseconds.
 */
export function* findWalls(storeys: Storeys, level: Level, { covers, leaves }: OnThem): Generator<ClimbWall, undefined> {
  if (!level.cast) return;
  const used = new Set<Stretch>();
  const all = runs(stretches(storeys)).flatMap(cutTo).map((run) => ({ run, own: worth(run, covers) })).sort((a, b) => b.own - a.own);
  for (const { run } of all) {
    if (run.some((one) => used.has(one))) continue;
    const wall = survey(level, run, covers, leaves);
    if (!wall) continue;
    for (const one of run) used.add(one);
    yield wall;
  }
}
