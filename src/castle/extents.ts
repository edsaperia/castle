// Where things outside are, roughly: how low and how high they reach in each square of a map of the castle, and in larger
// squares further off. `outlook.ts` asks of these whether anything of them can be in sight. They are worked out on the threads
// that make the things, as plain numbers.

export interface Extent {
  /** Squares of the map, by number, and the lowest and highest place in each. */
  squares: Int32Array;
  heights: Float32Array;
  /** What lies off the map: x, y, radius, and its lowest and highest place, for each. */
  far: Float32Array;
}

/** The map has so many squares each way, so wide, round the plan's middle. The usual castle reaches 24 from there. */
export const ACROSS = 48;
export const SQUARE = 1.2;
export const REACH = (ACROSS * SQUARE) / 2;

/** Everything is taken to reach this much further than it does. */
const SPARE = 0.25;
/** Off the map things are gathered in squares of at least this. */
const FAR_SQUARE = 6;

/** Gathers boxes, in the plan's coordinates, z up. */
export class ExtentMaker {
  private readonly near = new Map<number, [number, number]>();
  private readonly far = new Map<string, [x: number, y: number, radius: number, low: number, high: number]>();

  add(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void {
    [x0, x1, y0, y1, z0, z1] = [x0 - SPARE, x1 + SPARE, y0 - SPARE, y1 + SPARE, z0 - SPARE, z1 + SPARE];
    if (Math.min(x0, y0) >= -REACH && Math.max(x1, y1) < REACH) {
      const [i0, i1, j0, j1] = [x0, x1, y0, y1].map((v) => Math.floor((v + REACH) / SQUARE));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const known = this.near.get(j * ACROSS + i);
          if (!known) this.near.set(j * ACROSS + i, [z0, z1]);
          else [known[0], known[1]] = [Math.min(known[0], z0), Math.max(known[1], z1)];
        }
      }
      return;
    }
    const [x, y, own] = [(x0 + x1) / 2, (y0 + y1) / 2, Math.hypot(x1 - x0, y1 - y0) / 2];
    // The further off, the coarser: what counts is how wide it is to look at.
    const size = FAR_SQUARE * 2 ** Math.max(0, Math.ceil(Math.log2(Math.max(Math.hypot(x, y) / 60, own / FAR_SQUARE))));
    const [i, j] = [Math.floor(x / size), Math.floor(y / size)];
    const [cx, cy] = [(i + 0.5) * size, (j + 0.5) * size];
    const radius = Math.hypot(x - cx, y - cy) + own;
    const known = this.far.get(`${size} ${i} ${j}`);
    if (!known) this.far.set(`${size} ${i} ${j}`, [cx, cy, radius, z0, z1]);
    else [known[2], known[3], known[4]] = [Math.max(known[2], radius), Math.min(known[3], z0), Math.max(known[4], z1)];
  }

  finish(): Extent {
    const { near, far } = this;
    return { squares: Int32Array.from(near.keys()), heights: Float32Array.from([...near.values()].flat()), far: Float32Array.from([...far.values()].flat()) };
  }
}

/** Of a shape's triangles, by its corners as they are drawn: x, y up, z. `toPlan` is a matrix's 16 numbers, if they are not in the plan's coordinates. */
export function extentOf(positions: ArrayLike<number>, index: ArrayLike<number>, toPlan?: ArrayLike<number>): Extent {
  const maker = new ExtentMaker();
  const m = toPlan;
  for (let k = 0; k < index.length; k += 3) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let c = 0; c < 3; c++) {
      const at = index[k + c] * 3;
      const [px, py, pz] = [positions[at], positions[at + 1], positions[at + 2]];
      const x = m ? m[0] * px + m[4] * py + m[8] * pz + m[12] : px;
      const z = m ? m[1] * px + m[5] * py + m[9] * pz + m[13] : py;
      const y = -(m ? m[2] * px + m[6] * py + m[10] * pz + m[14] : pz);
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (z < z0) z0 = z;
      if (z > z1) z1 = z;
    }
    maker.add(x0, x1, y0, y1, z0, z1);
  }
  return maker.finish();
}
