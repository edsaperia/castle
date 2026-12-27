// The castle's grounds, as plain data (docs/GROUNDS.md): the clear, fairly flat land round it is mown as lawn, and where it
// is flattest it is laid out in square plots with gravel paths between, in line with the castle. What is planted in them goes by the list of plots.
import * as THREE from 'three';
import type { Point } from '../grid/grid';
import { inFrame, type Entrance } from './entrances';

/**
 * What a plot is for. A `lawn` is only that. The others are lawn or bare beds until something is planted there: `beds` has
 * four beds round a cross of grass, a `knot garden` one square bed, and a `maze` is a large lawn with space for a hedge maze.
 */
export type PlotKind = 'lawn' | 'beds' | 'knot garden' | 'maze';

/** A rectangle square to the front gate, in its frame (`entrances.ts`): its middle, `along` and `out`, and half its sizes. */
export interface Rect { at: Point; half: readonly [along: number, out: number] }

export interface Plot extends Rect {
  kind: PlotKind;
  /** Whether the road runs over some of it. Those are always lawn. */
  isCrossed: boolean;
  /** Bare earth to plant in, inside it. */
  beds: Rect[];
  /** The gravel paths round it, along its four sides: left, right, near and far as seen from the gate. */
  paths: [Rect, Rect, Rect, Rect];
}

export interface Grounds {
  plots: Plot[];
  /** How much of the land is mown round each place of a net over the grounds, 0 to 255: lawn is where it is over half. */
  lawn: Uint8Array<ArrayBuffer>;
  /** The middle of the net and of the grounds, in the front gate's frame: the castle's own. */
  middle: Point;
}

/** The land as the grounds find it, by place in the front gate's frame. */
export interface Lawnable {
  heightAt(along: number, out: number): number;
  /** Whether nothing keeps a lawn from a place: stone, a moat, water, snow. */
  isClear(along: number, out: number): boolean;
  /** How far a place is from the middle of the road. */
  fromRoad(along: number, out: number): number;
  /** The trees near, as places. */
  trees: readonly Point[];
}

/** From the middle of one path to the middle of the next, and how wide a path is. */
export const PITCH = 6;
export const PATH_WIDTH = 0.8;
/** The grounds reach this far from the castle's middle. */
export const GROUNDS_REACH = 46;
/** Steeper than this, in rise over run, is no lawn. */
const STEEPEST = 0.24;
/** One tree is cut down for a plot. Where there are more, the wood begins. */
const TREES_CUT = 1;
/** Fewer plots together than this are no grounds, just a patch of grass by itself. */
const FEWEST = 3;
/** Half the road, and a verge. */
const ROAD = 1.3;
/** How often along each side a plot is looked at. */
const LOOKS = 6;

const HALF = (PITCH - PATH_WIDTH) / 2;
const key = (i: number, j: number) => `${i},${j}`;

/** The four paths round a rectangle. */
function pathsRound({ at: [u, v], half: [a, b] }: Rect): Plot['paths'] {
  const w = PATH_WIDTH / 2;
  return [
    { at: [u - a - w, v], half: [w, b + 2 * w] }, { at: [u + a + w, v], half: [w, b + 2 * w] },
    { at: [u, v - b - w], half: [a + 2 * w, w] }, { at: [u, v + b + w], half: [a + 2 * w, w] },
  ];
}

/** Four beds round a cross of grass, or one square one. */
function bedsIn(kind: PlotKind, { at: [u, v], half: [a, b] }: Rect): Rect[] {
  if (kind === 'knot garden') return [{ at: [u, v], half: [a - 0.7, b - 0.7] }];
  if (kind !== 'beds') return [];
  const [edge, gap] = [0.45, 0.4];
  const half = [(a - edge - gap) / 2, (b - edge - gap) / 2] as const;
  return [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => ({ at: [u + x * (gap + half[0]), v + y * (gap + half[1])], half }));
}

/** Lays plots wherever a whole one fits, on the lattice that has space for the most, above all before the gate. `middle` is the castle's, in the gate's frame. */
export function layGrounds(all: Lawnable, middle: Point, chance: (name: string) => number): Grounds {
  // Of a whole forest, only the trees that are near.
  const land = { ...all, trees: all.trees.filter(([u, v]) => Math.hypot(u - middle[0], v - middle[1]) < GROUNDS_REACH + PITCH) };
  const grounds: Grounds = { plots: [], lawn: mown(land, middle), middle };
  let best = new Map<string, { at: Point; isCrossed: boolean }>();
  let most = 0;
  // Even about the way in: with a row of plots on it, or a path.
  for (const across of [0, PITCH / 2]) {
    for (let shift = 0; shift < PITCH; shift += 1) {
      const found = fitted(land, grounds, across, shift);
      // Those by the road and before the gate are what is seen on the way in.
      const worth = [...found.values()].reduce((sum, { at, isCrossed }) => sum + (isCrossed ? 4 : at[1] > 0 ? 3 : 1), 0);
      if (worth > most) [best, most] = [found, worth];
    }
  }
  const { plots } = grounds;
  const isFree = (i: number, j: number) => best.has(key(i, j)) && !best.get(key(i, j))!.isCrossed;
  const add = (kind: PlotKind, rect: Rect, isCrossed = false) => plots.push({ ...rect, kind, isCrossed, beds: bedsIn(kind, rect), paths: pathsRound(rect) });

  // One maze, over four plots and the paths between them.
  const places = [...best.keys()].map((one) => one.split(',').map(Number) as [number, number]);
  const squares = places.filter(([i, j]) => [[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => isFree(i + a, j + b)));
  const maze = squares[Math.floor(chance('maze') * squares.length)];
  if (maze) {
    const [i, j] = maze;
    const [low, high] = [best.get(key(i, j))!.at, best.get(key(i + 1, j + 1))!.at];
    add('maze', { at: [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2], half: [HALF + PITCH / 2, HALF + PITCH / 2] });
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) best.delete(key(i + a, j + b));
  }
  for (const { at, isCrossed } of best.values()) {
    // The same on both sides of the way in.
    const roll = chance(`plot ${Math.abs(at[0]).toFixed(1)} ${at[1].toFixed(1)}`);
    const kind = isCrossed || roll < 0.45 ? 'lawn' : roll < 0.8 ? 'beds' : 'knot garden';
    add(kind, { at, half: [HALF, HALF] }, isCrossed);
  }
  return grounds;
}

/** The net that the lawn is kept on, one place a unit. */
const NET = 2 * GROUNDS_REACH + 3;
/** Land steeper than this is not mown, nor any with so many trees within this distance. */
const LAWN = { steepest: 0.36, trees: 3, within: 3.2, fewest: 60 };

function mown({ heightAt, isClear, trees }: Lawnable, [mu, mv]: Point): Uint8Array<ArrayBuffer> {
  const place = (k: number) => k - (NET - 1) / 2;
  const isMown = new Uint8Array(NET * NET);
  /** How many trees stand near each place. */
  const wooded = new Uint8Array(NET * NET);
  for (const [x, y] of trees) {
    const [column, row] = [x - mu - place(0), y - mv - place(0)];
    for (let r = Math.max(0, Math.ceil(row - LAWN.within)); r <= Math.min(NET - 1, row + LAWN.within); r++) {
      for (let c = Math.max(0, Math.ceil(column - LAWN.within)); c <= Math.min(NET - 1, column + LAWN.within); c++) {
        if (Math.hypot(c - column, r - row) < LAWN.within) wooded[r * NET + c]++;
      }
    }
  }
  for (let row = 1; row < NET - 1; row++) {
    for (let column = 1; column < NET - 1; column++) {
      const [u, v] = [mu + place(column), mv + place(row)];
      if (Math.hypot(place(column), place(row)) > GROUNDS_REACH || wooded[row * NET + column] >= LAWN.trees || !isClear(u, v)) continue;
      if (Math.hypot(heightAt(u + 1, v) - heightAt(u - 1, v), heightAt(u, v + 1) - heightAt(u, v - 1)) > 2 * LAWN.steepest) continue;
      isMown[row * NET + column] = 1;
    }
  }
  // Scraps by themselves are left as meadow.
  const seen = new Uint8Array(NET * NET);
  isMown.forEach((value, start) => {
    if (!value || seen[start]) return;
    const patch = [start];
    seen[start] = 1;
    for (const i of patch) for (const next of [i - 1, i + 1, i - NET, i + NET]) if (isMown[next] && !seen[next]) { seen[next] = 1; patch.push(next); }
    if (patch.length < LAWN.fewest) for (const i of patch) isMown[i] = 0;
  });
  // Averaged with the places round it twice, which rounds its edge off.
  let share = Float32Array.from(isMown);
  for (let round = 0; round < 2; round++) {
    share = share.map((_, i) => {
      let all = 0;
      for (const dy of [-NET, 0, NET]) for (const dx of [-1, 0, 1]) all += (share[i + dx + dy] ?? 0) / 9;
      return all;
    });
  }
  return Uint8Array.from(share, (value) => Math.round(value * 255));
}

/** The same grounds with less of their lawn mown: `left` says how much, from 0 to 1, by place in the front gate's frame. */
export function lessMown(grounds: Grounds, left: (u: number, v: number) => number): Grounds {
  const { lawn, middle: [mu, mv] } = grounds;
  return { ...grounds, lawn: lawn.map((mown, i) => (mown === 0 ? 0 : Math.round(mown * left((i % NET) - (NET - 1) / 2 + mu, Math.floor(i / NET) - (NET - 1) / 2 + mv)))) };
}

/** How much of the land round a place is mown, 0 to 1, between the places of the net. */
export function mownAt({ lawn, middle }: Grounds, u: number, v: number): number {
  const [x, y] = [u - middle[0] + (NET - 1) / 2, v - middle[1] + (NET - 1) / 2];
  const [column, row] = [Math.floor(x), Math.floor(y)];
  if (column < 0 || row < 0 || column >= NET - 1 || row >= NET - 1) return 0;
  const [s, t, i] = [x - column, y - row, row * NET + column];
  return ((lawn[i] * (1 - s) + lawn[i + 1] * s) * (1 - t) + (lawn[i + NET] * (1 - s) + lawn[i + NET + 1] * s) * t) / 255;
}

function fitted({ heightAt, isClear, fromRoad, trees }: Lawnable, grounds: Grounds, across: number, shift: number) {
  const found = new Map<string, { at: Point; isCrossed: boolean }>();
  const [mu, mv] = grounds.middle;
  const most = Math.ceil(GROUNDS_REACH / PITCH) + 1;
  const whole = PITCH / 2 + PATH_WIDTH / 2;
  for (let i = -most; i <= most; i++) {
    for (let j = -most; j <= most; j++) {
      const at: Point = [mu + i * PITCH + across, mv + j * PITCH + shift];
      if (Math.hypot(at[0] - mu, at[1] - mv) + whole * Math.SQRT2 > GROUNDS_REACH) continue;
      // Most places are ruled out by the lawn, which is quick to look at.
      if ([-1, 0, 1].some((a) => [-1, 0, 1].some((b) => mownAt(grounds, at[0] + a * HALF, at[1] + b * HALF) < 0.4))) continue;
      if (trees.filter(([x, y]) => Math.abs(x - at[0]) < whole && Math.abs(y - at[1]) < whole).length > TREES_CUT) continue;
      const isByRoad = fromRoad(...(at as [number, number])) < whole * Math.SQRT2 + 2 * ROAD;
      let [isGood, near] = [true, Infinity];
      for (let a = 0; isGood && a <= LOOKS; a++) {
        for (let b = 0; isGood && b <= LOOKS; b++) {
          const [u, v] = [at[0] + (a / LOOKS - 0.5) * 2 * whole, at[1] + (b / LOOKS - 0.5) * 2 * whole];
          if (isByRoad) near = Math.min(near, fromRoad(u, v));
          isGood = isClear(u, v) && Math.hypot(heightAt(u + 0.6, v) - heightAt(u - 0.6, v), heightAt(u, v + 0.6) - heightAt(u, v - 0.6)) < STEEPEST * 1.2;
        }
      }
      if (isGood) found.set(key(i, j), { at, isCrossed: near < ROAD + (2 * whole) / LOOKS });
    }
  }
  // Only plots that hang together.
  const seen = new Set<string>();
  for (const start of [...found.keys()]) {
    if (seen.has(start)) continue;
    const group = [start];
    seen.add(start);
    for (const one of group) {
      const [i, j] = one.split(',').map(Number);
      for (const next of [key(i + 1, j), key(i - 1, j), key(i, j + 1), key(i, j - 1)]) if (found.has(next) && !seen.has(next)) { seen.add(next); group.push(next); }
    }
    if (group.length < FEWEST) for (const one of group) found.delete(one);
  }
  return found;
}

/** How far inside a rectangle a place is; below 0 outside it. */
export const inside = ({ at, half }: Rect, u: number, v: number): number => Math.min(half[0] - Math.abs(u - at[0]), half[1] - Math.abs(v - at[1]));

/** Whether a place in the front gate's frame is kept short or bare: on a lawn, a plot or a path of the grounds. */
export const isKept = (grounds: Grounds, u: number, v: number): boolean =>
  mownAt(grounds, u, v) > 0.47 || grounds.plots.some(({ at, half }) => Math.abs(u - at[0]) < half[0] + PATH_WIDTH && Math.abs(v - at[1]) < half[1] + PATH_WIDTH);

/** A map of the grounds for the drawing: how far inside a lawn, a path and a bed each place is. */
export const GROUNDS_MAP = { size: 384, across: 2 * GROUNDS_REACH + 2, furthest: 2 };

/** Red is for the lawns of plots, green for plots with their paths, blue for beds, and alpha for the lawn round them. The grounds' middle is in the middle of the map, `along` runs right and `out` up. */
export function groundsMap(grounds: Grounds): Uint8Array<ArrayBuffer> {
  const { plots, middle: [mu, mv] } = grounds;
  const { size, across, furthest } = GROUNDS_MAP;
  const pixels = new Uint8Array(size * size * 4);
  const place = (k: number) => ((k + 0.5) / size - 0.5) * across;
  const spot = (value: number) => ((value / across) + 0.5) * size - 0.5;
  const draw = (rect: Rect, channel: number) => {
    const { at, half } = rect;
    const [left, right, low, high] = [spot(at[0] - mu - half[0] - furthest), spot(at[0] - mu + half[0] + furthest), spot(at[1] - mv - half[1] - furthest), spot(at[1] - mv + half[1] + furthest)];
    for (let row = Math.max(0, Math.floor(low)); row <= Math.min(size - 1, Math.ceil(high)); row++) {
      for (let column = Math.max(0, Math.floor(left)); column <= Math.min(size - 1, Math.ceil(right)); column++) {
        const share = Math.max(0, Math.min(1, inside(rect, mu + place(column), mv + place(row)) / (2 * furthest) + 0.5));
        const i = (row * size + column) * 4 + channel;
        pixels[i] = Math.max(pixels[i], Math.round(share * 255));
      }
    }
  };
  for (const { at, half, beds } of plots) {
    draw({ at, half }, 0);
    draw({ at, half: [half[0] + PATH_WIDTH, half[1] + PATH_WIDTH] }, 1);
    for (const bed of beds) draw(bed, 2);
  }
  for (let row = 0; row < size; row++) for (let column = 0; column < size; column++) pixels[(row * size + column) * 4 + 3] = Math.round(mownAt(grounds, mu + place(column), mv + place(row)) * 255);
  return pixels;
}

/** Takes x and z on the land, as it is drawn, to a place on the map of the grounds, from 0 to 1. */
export function toGroundsMap(front: Pick<Entrance, 'at' | 'along' | 'out'>, toPlan: THREE.Matrix4): THREE.Matrix3 {
  const [mu, mv] = inFrame(front, 0, 0);
  const at = (x: number, z: number) => {
    const place = new THREE.Vector3(x, 0, z).applyMatrix4(toPlan);
    const [u, v] = inFrame(front, place.x, -place.z);
    return [(u - mu) / GROUNDS_MAP.across + 0.5, (v - mv) / GROUNDS_MAP.across + 0.5];
  };
  const [[a, b], [c, d], [e, f]] = [at(0, 0), at(1, 0), at(0, 1)];
  return new THREE.Matrix3(c - a, e - a, a, d - b, f - b, b, 0, 0, 1);
}
