import type { CurtainWall } from '../recipe/recipe';
import type { Rng } from '../rng';
import type { Motion } from '../symmetry/symmetry';
import { centreOf, imagesOf, type Lattice } from './lattice';

/** Where a castle's curtain wall runs, before anything is built inside it. */
export interface Walls {
  /** The front gate is `deep` cells before the castle's middle, and the wall is about `back` behind it and `wide` either side. */
  deep: number;
  back: number;
  wide: number;
  /** Whether it is a plain rectangle, all four sides straight. */
  isStraight: boolean;
  /** The cells inside the outer edge of the curtain wall. */
  inside: Uint8Array;
  /** How many floors of each cell of a curtain wall are solid; 0 for all other cells. */
  curtain: Uint8Array;
  /** The outer bailey, between two rings. Nothing is laid out there but courts and what leans on the wall. */
  bailey: Uint8Array;
  /** The cells of the entrance: a hall behind the gate, or with a symmetry about the middle, from every gate to there. */
  hall: number[];
  /** The cells behind each gate, the front gate's first. */
  gates: number[];
  /** The cells that are octagon towers. */
  towers: number[];
  /** Low buildings against the outer of two rings, each a cell for a stair and one for its door. */
  leanTos: [number, number][];
  /** How many cells further in the inner of two rings stands than the outer; 0 with one ring. */
  ringInset: number;
  /** How far each cell is from the outside, in steps and diagonal steps: 1 on the curtain wall. 0 is outside. */
  depth: Uint8Array;
}

export interface WallRequest {
  shape: CurtainWall;
  /** The motions that the wall and its towers are symmetric under. */
  motions: readonly Motion[];
  /** Whether everything is laid out round the middle, with a gate on every image of the front. */
  isRound: boolean;
  /** Whether its eight sides are to be as nearly alike as the grid allows. */
  isEightfold: boolean;
  /** Whether the castle's wings are free, and the wall with them. */
  hasFreeWings: boolean;
  radius: number;
  floors: number;
  /** The entrance hall is this many cells wide on either side of its middle. */
  hallHalfWidth: number;
  /** With two rings, how far it reaches in past the inner one. */
  hallPastRing: number;
  /** How wide the outer bailey is between them, in cells. */
  baileyWidth: number;
  /** How far the site reaches in each direction, for a wall that follows its edge: see `siteEdge.ts`. */
  edge?: readonly number[];
}

const LONG_EDGE = 1 + Math.SQRT1_2;
/** From an octagon's middle to its corners. */
const OCTAGON_REACH = Math.hypot(0.5, (1 + Math.SQRT2) / 2);
/** How deep the entrance hall is behind a single wall. */
const HALL_DEEP = 3;
/** Towers along a straight stretch of wall are at least this many steps apart. */
const TOWER_SPACING = 4;
/** And on a slanting one, where that is two corners along. */
const CORNER_SPACING = 4;
/** An irregular wall comes in to this share of the way out where the site is narrowest. */
const NARROWEST = 0.68;

/** This wall can't be built; another try, with other random choices, may be. */
export class NoWall extends Error {}

interface Extent {
  deep: number;
  wide: number;
}

/** Whether an octagon tower this far out stands inside the footprint. */
const fits = ({ deep, wide }: Extent, radius: number) => Math.hypot(deep, wide) * LONG_EDGE + OCTAGON_REACH <= radius;

/** The largest curtain walls whose corner towers stand inside the footprint, not far from square. */
function extentsWithin(radius: number): Extent[] {
  const all = Array.from({ length: 400 }, (_, i) => ({ deep: Math.floor(i / 20), wide: i % 20 })).filter((extent) => fits(extent, radius));
  const near = all.filter(({ deep, wide }) => Math.abs(deep - wide) <= 2 && !fits({ deep: deep + 1, wide }, radius) && !fits({ deep, wide: wide + 1 }, radius));
  const area = Math.max(...near.map(({ deep, wide }) => deep * wide));
  return near.filter(({ deep, wide }) => deep * wide >= area * 0.93);
}

/** A square with its corners cut off: |a| and |b| at most `deep`, and together at most `sum`. */
export interface Octagon {
  deep: number;
  sum: number;
}

function octagonsWithin(radius: number, hallHalfWidth: number): Octagon[] {
  const all = Array.from({ length: 400 }, (_, i) => ({ deep: 6 + Math.floor(i / 20), sum: 6 + Math.floor(i / 20) + (i % 20) }))
    // The straight sides are long enough for the gate and a tower on each side of it, and the cut corners clear to see.
    .filter(({ deep, sum }) => sum - deep >= Math.max(hallHalfWidth + 2, 0.35 * deep) && 2 * deep - sum >= Math.max(3, 0.4 * deep) && fits({ deep, wide: sum - deep }, radius));
  const area = ({ deep, sum }: Octagon) => (2 * deep + 1) ** 2 - 2 * (2 * deep - sum) * (2 * deep - sum + 1);
  const largest = Math.max(...all.map(area));
  return all.filter((octagon) => area(octagon) >= largest * 0.93);
}

/** How much longer the slanting sides of a wall are than the straight ones, as a share: measured between corner towers. */
export const unevenness = ({ deep, sum }: Octagon) => ((2 * deep - sum) * Math.SQRT2) / (2 * (sum - deep)) - 1;

export function makeWalls(request: WallRequest, lattice: Lattice, rng: Rng): Walls {
  return new WallMaker(request, lattice, rng).make();
}

class WallMaker {
  private readonly images: Int32Array[];
  private readonly cells: number[];
  /** How deep the inner of two rings is: past the outer one and the bailey. */
  private readonly innerRing: number;

  constructor(private readonly request: WallRequest, private readonly lattice: Lattice, private readonly rng: Rng) {
    this.images = request.motions.map((motion) => imagesOf(lattice, motion));
    this.cells = Array.from({ length: lattice.count }, (_, cell) => cell);
    this.innerRing = request.baileyWidth + 2;
  }

  make(): Walls {
    const { lattice, request: { shape, isRound, hallHalfWidth: half, floors, hasFreeWings, hallPastRing } } = this;
    const { a, b } = lattice;
    // A plain square needs none of what the other shapes do, and comes out as it always has.
    const isPlain = shape === 'square' && !hasFreeWings && !isRound && this.request.motions.every(({ aa }) => aa === 1);
    const inside = this.shapeOf(shape);
    if (hasFreeWings) this.cutCorner(inside);
    const depth = this.depths(inside);
    if (this.request.isEightfold && shape === 'concentric' && !hasFreeWings) this.evenRings(depth);
    const furthest = (axis: 'a' | 'b', way: 1 | -1) => {
      let steps = 0;
      while (inside[axis === 'a' ? lattice.at(way * (steps + 1), 0) : lattice.at(0, way * (steps + 1))]) steps++;
      return steps;
    };
    const [deep, back, wide] = [furthest('a', -1), furthest('a', 1), Math.min(furthest('b', -1), furthest('b', 1))];

    const isDouble = shape === 'concentric';
    const wallFloors = isDouble ? (floors >= 4 ? 2 : 1) : floors >= 5 ? 2 : 1;
    const hallDeep = isDouble ? this.innerRing + hallPastRing : HALL_DEEP;
    const front = this.cells.filter((cell) => Math.abs(b(cell)) <= half && a(cell) >= -deep && a(cell) < (isRound ? half + 1 : -deep + hallDeep));
    const hall = isRound ? this.withImages(front) : front;
    const isHall = new Set(hall);
    const curtain = new Uint8Array(lattice.count);
    const bailey = new Uint8Array(lattice.count);
    for (const cell of this.cells) {
      if (!inside[cell] || isHall.has(cell)) continue;
      if (depth[cell] === 1) curtain[cell] = isDouble ? 1 : wallFloors;
      else if (isDouble && depth[cell] === this.innerRing) curtain[cell] = wallFloors;
      else if (isDouble && depth[cell] < this.innerRing) bailey[cell] = 1;
    }
    const gate = lattice.at(-deep, 0);
    const gates = isRound ? this.withImages([gate]) : [gate];
    const towers = isPlain ? this.squareTowers({ deep, wide }) : this.towers(curtain, depth, isHall, isDouble);
    return { deep, back, wide, isStraight: shape === 'square', inside, curtain, bailey, hall, gates, towers, ringInset: isDouble ? this.innerRing - 1 : 0, leanTos: isDouble && this.request.baileyWidth > 1 ? this.leanTos(depth, isHall) : [], depth };
  }

  private octagon: Octagon | null = null;

  /** In an eightfold castle the inner ring is as even as the outer, and not just the same distance in all round. */
  private evenRings(depth: Uint8Array) {
    const { lattice: { a, b }, innerRing } = this;
    const { deep, sum } = this.octagon!;
    const inset = innerRing - 1;
    const inner = { deep: deep - inset, sum: Math.min(Math.round((deep - inset) * Math.SQRT2), sum - 4) };
    const within = Uint8Array.from(this.cells, (cell) => (Math.max(Math.abs(a(cell)), Math.abs(b(cell))) <= inner.deep && Math.abs(a(cell)) + Math.abs(b(cell)) <= inner.sum ? 1 : 0));
    this.depths(within).forEach((steps, cell) => { depth[cell] = steps > 0 ? steps + inset : Math.min(depth[cell], inset); });
  }

  private below(count: number): number {
    return Math.floor(this.rng() * count);
  }

  private pick<T>(choices: readonly T[]): T {
    return choices[this.below(choices.length)];
  }

  private withImages(cells: readonly number[]): number[] {
    return [...new Set(this.images.flatMap((image) => cells.map((cell) => image[cell])))];
  }

  private shapeOf(shape: CurtainWall): Uint8Array {
    const { lattice: { a, b }, request: { radius, motions, hallHalfWidth } } = this;
    const where = (holds: (a: number, b: number) => boolean) => Uint8Array.from(this.cells, (cell) => (holds(a(cell), b(cell)) ? 1 : 0));
    if (shape === 'irregular') return this.irregular();
    if (shape === 'square') {
      const extents = extentsWithin(radius);
      // A symmetry that swaps the two ways across needs them the same.
      const swaps = motions.some(({ aa }) => aa === 0);
      const even = Math.max(...extents.map(({ deep, wide }) => Math.min(deep, wide)));
      const { deep, wide } = swaps ? { deep: even, wide: even } : this.pick(extents);
      return where((x, y) => Math.abs(x) <= deep && Math.abs(y) <= wide);
    }
    const octagons = octagonsWithin(radius, hallHalfWidth);
    if (octagons.length === 0) throw new NoWall();
    this.octagon = this.request.isEightfold
      ? octagons.reduce((best, one) => (Math.abs(unevenness(one)) < Math.abs(unevenness(best)) ? one : best)) : this.pick(octagons);
    const { deep, sum } = this.octagon;
    return where((x, y) => Math.abs(x) <= deep && Math.abs(y) <= deep && Math.abs(x) + Math.abs(y) <= sum);
  }

  /** Every cell that stands inside the site's edge, tidied so that the wall has no thin spurs or nicks. */
  private irregular(): Uint8Array {
    const { lattice, request: { radius, hallHalfWidth, isRound } } = this;
    const { a, b } = lattice;
    const reach = this.reachOfSite();
    const stands = this.cells.map((cell) => {
      const [x, y] = centreOf(lattice, cell);
      return Math.hypot(x, y) + OCTAGON_REACH <= Math.min(radius, reach(Math.atan2(y, x)));
    });
    // Only what is there on every side, where the outline is to be symmetric.
    let inside = Uint8Array.from(this.cells, (cell) => (this.images.every((image) => image[cell] >= 0 && stands[image[cell]]) ? 1 : 0));
    for (const cell of this.cells) {
      if (inside[cell] || !this.images.every((image) => { const [x, y] = centreOf(lattice, image[cell]); return Math.hypot(x, y) + OCTAGON_REACH <= radius; })) continue;
      if (lattice.neighbours[cell].filter((n) => n >= 0 && inside[n]).length >= 3) inside[cell] = 2;
    }
    inside = inside.map((is) => (is ? 1 : 0));
    // The gate stands in a straight stretch, with a tower on either side.
    const columns = Array.from({ length: 2 * hallHalfWidth + 5 }, (_, i) => i - hallHalfWidth - 2);
    const frontOf = (column: number) => {
      let deep = 0;
      while (inside[lattice.at(-deep - 1, column)]) deep++;
      return deep;
    };
    const deep = Math.min(...columns.map(frontOf));
    if (deep < 7) throw new NoWall('the site is too shallow before the gate');
    const cut = this.cells.filter((cell) => a(cell) < -deep && Math.abs(b(cell)) <= hallHalfWidth + 2);
    for (const cell of isRound || this.images.length > 1 ? this.withImages(cut) : cut) if (cell >= 0) inside[cell] = 0;
    return this.withoutSpurs(inside);
  }

  /** Keeps the cells that are part of some block of 3 × 3, and of those, the ones joined to the middle. */
  private withoutSpurs(inside: Uint8Array): Uint8Array {
    const { lattice } = this;
    const { a, b, at } = lattice;
    const block = (cell: number) => Array.from({ length: 9 }, (_, i) => at(a(cell) - 1 + Math.floor(i / 3), b(cell) - 1 + (i % 3)));
    const kept = new Uint8Array(lattice.count);
    for (const cell of this.cells) {
      const cells = block(cell);
      if (cells.every((one) => one >= 0 && inside[one])) for (const one of cells) kept[one] = 1;
    }
    const joined = new Uint8Array(lattice.count);
    const queue = [at(0, 0)];
    if (!kept[queue[0]]) throw new NoWall('the site has no middle to build on');
    joined[queue[0]] = 1;
    for (const cell of queue) {
      for (const n of lattice.neighbours[cell]) {
        if (n < 0 || !kept[n] || joined[n]) continue;
        joined[n] = 1;
        queue.push(n);
      }
    }
    return joined;
  }

  /** How far the wall may stand out at each angle: as the site's own edge goes, or as one made up here. */
  private reachOfSite(): (angle: number) => number {
    const { request: { radius, edge, motions }, rng } = this;
    if (edge && edge.length > 0) {
      // The shape of the edge, drawn in until most of it is inside the footprint. Only what stands out furthest is cut off.
      const usual = edge.slice().sort((x, y) => x - y)[Math.floor(edge.length * 0.7)];
      const share = Math.min(1, radius / usual);
      return (angle) => {
        const at = ((angle / (2 * Math.PI) + 1) % 1) * edge.length;
        const [one, next] = [edge[Math.floor(at)], edge[(Math.floor(at) + 1) % edge.length]];
        return Math.max(NARROWEST * radius, (one + (next - one) * (at % 1)) * share);
      };
    }
    const waves = [2, 3, 4, 5, 7, 8].map((times) => ({ times, turn: rng() * 2 * Math.PI, height: (0.6 + 0.8 * rng()) / Math.sqrt(times) }));
    // Where the wall is to be symmetric, so is the edge: at each angle it is the mean of all the images'.
    const anglesOf = (angle: number) => {
      const [x, y] = [Math.cos(angle), Math.sin(angle)];
      const [a, b] = [x + y, y - x];
      return motions.map(({ aa, ab, ba, bb }) => {
        const [c, d] = [aa * a + ab * b, ba * a + bb * b];
        return Math.atan2(c + d, c - d);
      });
    };
    const height = (angle: number) => anglesOf(angle).reduce((total, one) => total + waves.reduce((sum, wave) => sum + wave.height * Math.cos(wave.times * one + wave.turn), 0), 0);
    const all = Array.from({ length: 72 }, (_, i) => height((i / 72) * 2 * Math.PI));
    const [low, high] = [Math.min(...all), Math.max(...all)];
    // Above its middling height the edge is beyond the footprint, so that most of the wall stands well out.
    return (angle) => radius * (NARROWEST + (1 - NARROWEST) * Math.min(1, (1.7 * (height(angle) - low)) / (high - low)));
  }

  /** Cuts a corner or two off, never so that the outline is still symmetric. */
  private cutCorner(inside: Uint8Array) {
    const { lattice: { a, b, at }, request: { hallHalfWidth: half } } = this;
    const before = inside.slice();
    for (let attempt = 0; attempt < 20; attempt++) {
      inside.set(before);
      const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]].sort(() => this.rng() - 0.5).slice(0, 1 + this.below(2));
      for (const [sideA, sideB] of corners) {
        const quarter = this.cells.filter((cell) => inside[cell] && a(cell) * sideA > half + 2 && b(cell) * sideB > half + 2);
        if (quarter.length === 0) continue;
        const [mostA, mostB] = [Math.max(...quarter.map((cell) => a(cell) * sideA)), Math.max(...quarter.map((cell) => b(cell) * sideB))];
        const [cutA, cutB] = [2 + this.below(2), 2 + this.below(2)];
        // A cut corner loses a strip of its own slope, and a square one a block.
        const outer = Math.max(...quarter.map((cell) => a(cell) * sideA + b(cell) * sideB));
        const isCut = outer < mostA + mostB;
        for (const cell of quarter) {
          const [x, y] = [a(cell) * sideA, b(cell) * sideB];
          if (isCut ? x + y > outer - cutA : x > mostA - cutA && y > mostB - cutB) inside[at(a(cell), b(cell))] = 0;
        }
      }
      inside.set(this.withoutSpurs(inside));
      if (this.images.some((image) => this.cells.some((cell) => inside[cell] !== inside[image[cell]]))) return;
    }
    throw new NoWall('no corner to cut off');
  }

  private depths(inside: Uint8Array): Uint8Array {
    const { lattice: { a, b, at } } = this;
    const depth = new Uint8Array(inside.length);
    const round = (cell: number) => Array.from({ length: 9 }, (_, i) => at(a(cell) - 1 + Math.floor(i / 3), b(cell) - 1 + (i % 3)));
    let layer = this.cells.filter((cell) => inside[cell] && round(cell).some((one) => one < 0 || !inside[one]));
    for (let steps = 1; layer.length > 0; steps++) {
      for (const cell of layer) depth[cell] = steps;
      layer = [...new Set(layer.flatMap(round))].filter((cell) => cell >= 0 && inside[cell] && depth[cell] === 0);
    }
    return depth;
  }

  /** Towers at the corners, either side of the gate, and along the sides. */
  private squareTowers({ deep, wide }: Extent): number[] {
    const { lattice, request: { hallHalfWidth: half } } = this;
    const along = this.below(3) - 1;
    return [[-deep, wide], [deep, wide], [-deep, half + 1], [along, wide]].flatMap(([a, b]) => [lattice.at(a, -b), lattice.at(a, b)]);
  }

  /** Towers either side of each gate, on every outward corner, and spaced along the straight stretches between. */
  private towers(curtain: Uint8Array, depth: Uint8Array, isHall: ReadonlySet<number>, isDouble: boolean): number[] {
    const { lattice } = this;
    const { neighbours, a, b } = lattice;
    const towers = new Set<number>();
    const add = (cell: number, spacing: number) => {
      const group = this.withImages([cell]);
      const isFree = group.every((one) => curtain[one] > 0 && neighbours[one].every((n) => !towers.has(n) && !group.includes(n))
        && [...towers, ...group].every((other) => other === one || Math.abs(a(one) - a(other)) + Math.abs(b(one) - b(other)) >= spacing));
      if (isFree) for (const one of group) towers.add(one);
    };
    const wall = this.cells.filter((cell) => curtain[cell] > 0);
    for (const cell of wall) if (depth[cell] === 1 && neighbours[cell].some((n) => isHall.has(n))) add(cell, 0);
    const outwards = (cell: number) => neighbours[cell].filter((n) => n < 0 || depth[n] < depth[cell]).length;
    for (const ring of isDouble ? [1, this.innerRing] : [1]) {
      const own = wall.filter((cell) => depth[cell] === ring);
      // On a slanting stretch every other cell is a corner, so there they are spaced too, starting from its ends.
      const isEnd = (cell: number) => neighbours[cell].some((n) => n >= 0 && depth[n] === ring && outwards(n) === 1);
      const corners = own.filter((cell) => outwards(cell) === 2);
      const isCorner = (cell: number) => corners.includes(cell) && isEnd(cell);
      for (const cell of corners) if (isEnd(cell)) add(cell, 0);
      if (!this.request.isEightfold) for (const cell of corners) add(cell, CORNER_SPACING);
      if (this.request.isEightfold) this.evenTowers(own, isCorner, add);
      const straight = (this.request.isEightfold ? [] : own).filter((cell) => outwards(cell) === 1).map((cell) => [this.rng(), cell]).sort((x, y) => x[0] - y[0]);
      for (const [, cell] of straight) add(cell, TOWER_SPACING);
    }
    return [...towers];
  }

  /**
   * Two towers on every side of a ring, as far from its corners on the slanting sides as on the straight ones: there the
   * gates' own towers set the distance.
   */
  private evenTowers(own: readonly number[], isCorner: (cell: number) => boolean, add: (cell: number, spacing: number) => void) {
    const { lattice: { a, b, at }, request: { hallHalfWidth: half } } = this;
    const corner = own.find((cell) => isCorner(cell) && a(cell) > b(cell) && b(cell) > 0);
    if (corner === undefined) return;
    const [deep, side] = [a(corner), b(corner)];
    const fromCorner = side - half - 1;
    add(at(deep, half + 1), 0);
    if (fromCorner > 0) add(at(deep - Math.max(1, Math.round(fromCorner / Math.SQRT2)), side + Math.max(1, Math.round(fromCorner / Math.SQRT2))), 0);
  }

  private leanTos(depth: Uint8Array, isHall: ReadonlySet<number>): [number, number][] {
    const { lattice: { neighbours, a, b } } = this;
    const found: [number, number][] = [];
    const isClear = (cell: number) => depth[cell] === 2 && neighbours[cell].some((n) => depth[n] === 1) && !neighbours[cell].some((n) => isHall.has(n));
    const places = this.cells.filter(isClear).flatMap((stair) => neighbours[stair].filter(isClear).map((door): [number, number, number] => [this.rng(), stair, door]))
      .sort((x, y) => x[0] - y[0]);
    for (const [, stair, door] of places) {
      if (found.length >= Math.max(1, Math.round(4 / this.images.length))) break;
      const isFar = found.flatMap((pair) => this.withImages(pair)).concat(this.withImages([stair]).slice(1))
        .every((other) => Math.abs(a(stair) - a(other)) + Math.abs(b(stair) - b(other)) >= 6);
      if (isFar) found.push([stair, door]);
    }
    return this.images.flatMap((image) => found.map(([stair, door]): [number, number] => [image[stair], image[door]]));
  }
}
