// What of the outside can be seen from a place, past the castle's own solid parts. From the eye it looks out along rays all
// round, and keeps for each how high the stone it has passed hides what is behind. It errs one way only: something hidden
// may be drawn, and nothing in sight may be left out. All of it is plain numbers, for it is worked out while walking.
import { FLOOR } from './measures';
import { ACROSS, REACH, SQUARE, type Extent } from './extents';
import { isBuilt, type Storeys } from './storeys';
import type { Point } from '../grid/grid';

/** What can be seen through a way out, from the eye: between two directions, and between two slopes. */
export interface WayOut { right: Point; left: Point; low: number; high: number }

/**
 * How far the eye may go before it has to look again. What stands at the edge of a wall is not hidden until this much
 * further round: a square of stone counts only if it is wholly within the cells, and the wall stands 0.12 outside those.
 */
export const LOOK_AGAIN = 0.06;
/** A part of all round, in plan: its middle, anticlockwise from the x axis in radians, and how far it goes to each side. */
export interface Facing { middle: number; half: number }

/** How many ways it looks, a power of 2. At the far side of a castle two of them are 0.15 apart. */
const RAYS = 2048;
/** The map's squares are made of so many smaller ones each way, for the solid stone. A ray goes so far at a time. */
const COARSE = 3;
const STEP = SQUARE / COARSE;
const FINE = ACROSS * COARSE;
/** A sample of a ray speaks for this far round it. */
const ROUND = STEP * Math.SQRT1_2 * 2;
/** Directions are gathered in so many parts for what is off the map. */
const PARTS = 128;
/** As `extents.ts` has it for what it is given. */
const BALL_SPARE = 0.25;

/** How near the line between two places comes to (0, 0). */
export function distanceTo([ax, ay]: Point, [bx, by]: Point): number {
  const [ex, ey] = [bx - ax, by - ay];
  const share = Math.min(1, Math.max(0, -(ax * ex + ay * ey) / (ex * ex + ey * ey || 1)));
  return Math.hypot(ax + ex * share, ay + ey * share);
}

const [COS, SIN] = [Math.cos, Math.sin].map((of) => Float64Array.from({ length: RAYS }, (_, i) => of((i / RAYS) * 2 * Math.PI)));

/** A square is as high as the lowest of nine places in it, on its rim, in its corners and in its middle. */
function findSolid(cells: readonly { outline: readonly Point[]; height: number }[]): Float32Array {
  const [apart, count] = [STEP / 2, 2 * FINE + 1];
  const at = new Float32Array(count * count);
  for (const { outline, height } of cells) {
    const range = (axis: 0 | 1) => {
      const all = outline.map((p) => (p[axis] + REACH) / apart);
      return [Math.max(0, Math.ceil(Math.min(...all) - 1e-6)), Math.min(count - 1, Math.floor(Math.max(...all) + 1e-6))];
    };
    const [[i0, i1], [j0, j1]] = [range(0), range(1)];
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const [x, y] = [i * apart - REACH, j * apart - REACH];
        // Two cells of different heights share their edge, which counts as the lower one.
        const isIn = outline.every(([px, py], k) => {
          const [qx, qy] = outline[(k + 1) % outline.length];
          return (qx - px) * (y - py) - (qy - py) * (x - px) > -1e-6;
        });
        if (isIn) at[j * count + i] = at[j * count + i] > 0 ? Math.min(at[j * count + i], height) : height;
      }
    }
  }
  const solid = new Float32Array(FINE * FINE);
  for (let j = 0; j < FINE; j++) {
    for (let i = 0; i < FINE; i++) {
      let least = Infinity;
      for (let dj = 0; dj <= 2; dj++) for (let di = 0; di <= 2; di++) least = Math.min(least, at[(2 * j + dj) * count + 2 * i + di]);
      solid[j * FINE + i] = least > 0 ? least : -Infinity;
    }
  }
  return solid;
}

export class Outlook {
  /** The height up to which each small square is certain to be stone, or rooms in stone, from the ground up. */
  private readonly solid: Float32Array;
  /** Higher than any roof or spire. */
  private readonly topmost: number;
  /** Between which heights something in each square of the map would be seen. */
  private readonly lowest = new Float32Array(ACROSS ** 2);
  private readonly highest = new Float32Array(ACROSS ** 2);
  /** The same as slopes, for what is off the map. */
  private readonly farLowest = new Float64Array(PARTS);
  private readonly farHighest = new Float64Array(PARTS);
  /** For each ray: the slopes it still sees between, from where it may be outside, and from where it is so for certain. */
  private readonly low = new Float64Array(RAYS);
  private readonly high = new Float64Array(RAYS);
  private readonly from = new Float64Array(RAYS);
  private readonly start = new Float64Array(RAYS);
  /** What each ray and its two neighbours see down to. */
  private readonly seen = new Float64Array(RAYS);
  /** The rays that look out at all. */
  private readonly active = new Uint16Array(RAYS);
  private eye: readonly [number, number, number] = [0, 0, 0];
  private isInside = true;
  private facing: Facing | null = null;

  constructor(storeys: Storeys) {
    const heights = [...storeys.cells.values()].flatMap(({ id, cell: { outline } }) => {
      if (storeys.isOverChannel(id)) return [];
      let floors = 0;
      while (isBuilt(storeys.at(floors + 1, id))) floors++;
      return floors > 0 ? [{ outline, height: floors * FLOOR }] : [];
    });
    this.solid = findSolid(heights);
    this.topmost = (storeys.highest + 4) * FLOOR;
  }

  /** Goes to a place in plan and a height, from where nothing is seen yet, and will look all round or only one way. What is any other way counts as hidden. */
  standAt(x: number, y: number, z: number, facing: Facing | null = null): void {
    this.facing = facing;
    this.eye = [x, y, z];
    this.isInside = Math.abs(x) < REACH && Math.abs(y) < REACH;
    this.lowest.fill(Infinity);
    this.highest.fill(-Infinity);
    this.farLowest.fill(Infinity);
    this.farHighest.fill(-Infinity);
  }

  /** Looks all round, from the open. */
  lookRound(): void {
    this.low.fill(-Infinity);
    this.high.fill(Infinity);
    this.from.fill(0);
    this.start.fill(0);
    this.march();
  }

  /** Looks out through some ways. What was seen before stays seen. */
  lookThrough(ways: readonly WayOut[]): void {
    if (ways.length === 0) return;
    const { low, high, from, start } = this;
    low.fill(Infinity);
    high.fill(-Infinity);
    from.fill(Infinity);
    start.fill(0);
    for (const { right, left, low: least, high: most } of ways) {
      const [a, b] = [right, left].map(([x, y]) => (Math.atan2(y, x) / (2 * Math.PI)) * RAYS);
      const [ex, ey] = [left[0] - right[0], left[1] - right[1]];
      // A little to each side as well, for the step the player may take before looking again.
      const [asideA, asideB] = [right, left].map((end) => Math.ceil((Math.atan(LOOK_AGAIN / Math.max(1e-3, Math.hypot(...end))) / (2 * Math.PI)) * RAYS) + 1);
      const first = Math.floor(a) - asideA;
      const count = Math.min(RAYS, Math.ceil(b < a ? b + RAYS - a : b - a) + asideA + asideB + 1);
      const [near, far] = [distanceTo(right, left), Math.max(Math.hypot(...right), Math.hypot(...left))];
      for (let i = 0; i < count; i++) {
        const ray = (first + i + 2 * RAYS) % RAYS;
        // Where it crosses the line between the way's two ends.
        const across = COS[ray] * ey - SIN[ray] * ex;
        const at = across > 1e-6 ? Math.min(far, Math.max(near, (right[0] * ey - right[1] * ex) / across)) : far;
        low[ray] = Math.min(low[ray], least);
        high[ray] = Math.max(high[ray], most);
        from[ray] = Math.min(from[ray], at);
        // One that gets out by two ways goes on through the castle to the further one.
        start[ray] = Math.max(start[ray], at);
      }
    }
    this.march();
  }

  private march() {
    const { low, high, from, start, seen, active, solid, topmost, lowest, highest, eye: [x, y, z], farLowest, farHighest } = this;
    let count = 0;
    let nearest = Infinity;
    if (this.facing && this.facing.half < Math.PI) {
      const { middle, half } = this.facing;
      const first = Math.ceil(((middle + half) / (2 * Math.PI)) * RAYS);
      const others = Math.floor(((Math.PI - half) / Math.PI) * RAYS);
      for (let i = 0; i < others; i++) from[(first + i) & (RAYS - 1)] = Infinity;
    }
    for (let ray = 0; ray < RAYS; ray++) {
      if (from[ray] === Infinity) continue;
      active[count++] = ray;
      nearest = Math.min(nearest, from[ray]);
    }
    if (!this.isInside) nearest = Math.max(nearest, Math.max(Math.abs(x), Math.abs(y)) - REACH);
    const furthest = Math.hypot(Math.abs(x) + REACH, Math.abs(y) + REACH);
    const [step, reach, fine, across, coarse] = [STEP, REACH, FINE, ACROSS, COARSE];
    const last = RAYS - 1;
    seen.set(low);
    for (let k = Math.max(0, Math.floor((nearest - ROUND) / step)); k * step < furthest; k++) {
      const far = (k + 0.5) * step;
      const [less, more] = [Math.max(far - ROUND, 0), far + ROUND];
      // Rays that pass on both sides of a crack must not hide what is seen through it: each sees what its neighbours do.
      for (let n = 0; n < count; n++) {
        const ray = active[n];
        const before = low[(ray - 1) & last];
        const own = low[ray];
        const after = low[(ray + 1) & last];
        seen[ray] = before < own ? (before < after ? before : after) : own < after ? own : after;
      }
      let over = 0;
      for (let n = 0; n < count; n++) {
        const ray = active[n];
        if (more < from[ray]) continue;
        const px = x + COS[ray] * far + reach;
        const py = y + SIN[ray] * far + reach;
        if (px < 0 || py < 0) continue;
        const i = (px / step) | 0;
        const j = (py / step) | 0;
        if (i >= fine || j >= fine) continue;
        const square = ((j / coarse) | 0) * across + ((i / coarse) | 0);
        const down = seen[ray];
        const up = high[ray];
        const bottom = z + down * (down > 0 ? less : more);
        const top = z + up * (up > 0 ? more : less);
        if (bottom < lowest[square]) lowest[square] = bottom;
        if (bottom > topmost && down > 0) over++;
        if (top > highest[square]) highest[square] = top;
        if (far < start[ray]) continue;
        const slope = (solid[j * fine + i] - z) / far;
        if (slope > low[ray]) low[ray] = slope;
      }
      // What a ray sees from here on is all over the highest spire: it need go no further.
      if (over > count / 8) {
        let left = 0;
        for (let n = 0; n < count; n++) if (seen[active[n]] <= 0 || z + seen[active[n]] * less <= topmost) active[left++] = active[n];
        count = left;
      }
    }
    for (let ray = 0; ray < RAYS; ray++) {
      if (from[ray] === Infinity) continue;
      const part = Math.floor((ray * PARTS) / RAYS);
      farLowest[part] = Math.min(farLowest[part], seen[ray]);
      farHighest[part] = Math.max(farHighest[part], high[ray]);
    }
  }

  /** Whether any of some things may be in sight. */
  sees({ squares, heights, far }: Extent): boolean {
    for (let i = 0; i < squares.length; i++) {
      if (this.lowest[squares[i]] < heights[i * 2 + 1] && this.highest[squares[i]] > heights[i * 2]) return true;
    }
    for (let i = 0; i < far.length; i += 5) if (this.seesFar(far[i], far[i + 1], far[i + 2], far[i + 3], far[i + 4])) return true;
    return false;
  }

  /** Whether any of a ball may be in sight, by its middle in plan, its height and its radius. */
  seesBall(x: number, y: number, z: number, radius: number): boolean {
    const reach = radius + BALL_SPARE;
    if (Math.max(Math.abs(x), Math.abs(y)) + reach >= REACH) return this.seesFar(x, y, reach, z - reach, z + reach);
    const [i0, i1, j0, j1] = [x - reach, x + reach, y - reach, y + reach].map((v) => Math.floor((v + REACH) / SQUARE));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) if (this.lowest[j * ACROSS + i] < z + reach && this.highest[j * ACROSS + i] > z - reach) return true;
    }
    return false;
  }

  private seesFar(px: number, py: number, radius: number, bottom: number, top: number): boolean {
    const { eye: [x, y, z] } = this;
    const [dx, dy] = [px - x, py - y];
    const away = Math.hypot(dx, dy);
    const near = away - radius;
    // Only what is beyond the whole of the castle is hidden by all of it.
    if (near <= 0.5 || (!this.isInside && near < Math.hypot(Math.abs(x) + REACH, Math.abs(y) + REACH))) return true;
    if (Math.max(Math.abs(px), Math.abs(py)) - radius < REACH) {
      // Part of it is over the map. What is this side of the wall it stands before is not hidden by that wall.
      if (Math.abs(px) - radius < REACH && Math.abs(py) - radius < REACH) return true;
    }
    const slope = (height: number, isLeast: boolean) => (height - z) / ((height > z) === isLeast ? away + radius : near);
    const [low, high] = [slope(bottom, true), slope(top, false)];
    const middle = (Math.atan2(dy, dx) / (2 * Math.PI)) * PARTS;
    const half = (Math.asin(Math.min(1, radius / away)) / (2 * Math.PI)) * PARTS;
    for (let part = Math.floor(middle - half); part <= Math.floor(middle + half); part++) {
      const own = (part + 2 * PARTS) % PARTS;
      if (this.farLowest[own] < high && this.farHighest[own] > low) return true;
    }
    return false;
  }
}
