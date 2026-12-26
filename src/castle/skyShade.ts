// How much of the sky's soft light gets to each corner of the castle's outside, worked out once when it is made: less at
// the foot of a wall, in a corner between two, under a ledge or an arch, and in a narrow court.
import { entrancesOf, fillsStorey } from './entrances';
import { FLOOR } from './measures';
import type { MeshData } from './meshData';
import { isBuilt, type Storeys } from './storeys';

/** The castle as blocks: this fine in plan, and a storey high. */
const FINE = 0.3;
/** Ways looked in: this many round, at each of these heights above level, in radians. */
const ROUND = 12;
const HEIGHTS = [0.12, 0.5, 1.05];
const FURTHEST = 14;
/** How far off it looks along each way: closely at first, then in longer steps. */
const STEPS = (() => {
  const steps = [FINE];
  while (steps.at(-1)! < FURTHEST) steps.push(steps.at(-1)! + Math.max(FINE, steps.at(-1)! * 0.35));
  return steps;
})();
/** What the pale stone all round throws back where the sky is hidden. */
const THROWN_BACK = 0.32;

/** What gets into the darkest corner. */
const DARKEST = 0.14;

/** A dimming close to a surface: how much of the light goes, and over what distance. */
const FOOT = { lost: 0.38, over: 0.45 };
const LEDGE = { lost: 0.38, over: 0.28 };
/** Under a ledge, which is this deep. */
const LEDGE_DEEP = 0.15;
/** Low down, less light comes from round about than high up over the roofs and trees. */
const LOW = { share: 0.86, until: 9 };

const near = (away: number, { lost, over }: { lost: number; over: number }) => 1 - lost * Math.exp(-Math.max(0, away) / over);

/** Which blocks are stone or a room, to look up quickly. */
class Blocks {
  private readonly across: number;
  private readonly half: number;
  private readonly storeysHigh: number;
  private readonly filled: Uint8Array;
  /** Nothing is over this. */
  readonly highest: number;

  /** The way across the channel, if there is one, and how far its banks are from its middle. */
  private readonly across0: number;
  private readonly across1: number;
  private readonly halfWidth: number;

  constructor(storeys: Storeys) {
    const { angle, halfWidth } = storeys.plan.channel ?? { angle: 0, halfWidth: 0 };
    [this.across0, this.across1, this.halfWidth] = [-Math.sin(angle), Math.cos(angle), halfWidth];
    this.half = storeys.plan.footprint.radius + 3;
    this.across = Math.ceil((this.half * 2) / FINE);
    this.storeysHigh = storeys.highest + 1;
    this.highest = this.storeysHigh * FLOOR;
    this.filled = new Uint8Array(this.across * this.across * this.storeysHigh);
    const gates = entrancesOf(storeys.plan).filter(({ kind }) => kind !== 'plain');
    for (let row = 0; row < this.across; row++) {
      for (let column = 0; column < this.across; column++) {
        const [x, y] = [(column + 0.5) * FINE - this.half, (row + 0.5) * FINE - this.half];
        if (gates.some(({ at }) => Math.abs(x - at[0]) < 5 && Math.abs(y - at[1]) < 5)) {
          for (let floor = 1; floor <= storeys.highest; floor++) if (fillsStorey(storeys.plan, x, y, floor)) this.filled[((floor - 1) * this.across + row) * this.across + column] = 1;
        }
        const cell = storeys.cellAt(x, y);
        if (!cell) continue;
        for (let floor = 1; floor <= storeys.highest; floor++) if (isBuilt(storeys.at(floor, cell))) this.filled[((floor - 1) * this.across + row) * this.across + column] = 1;
      }
    }
  }

  /** Whether a place is over a river or a gorge, whose sides are taken as upright. */
  private isInChannel(x: number, y: number): boolean {
    return Math.abs(x * this.across0 + y * this.across1) < this.halfWidth;
  }

  isFilled(x: number, y: number, z: number): boolean {
    if (z < 0) return !this.isInChannel(x, y);
    // This runs millions of times for a castle, so it makes no lists.
    const column = Math.floor((x + this.half) / FINE);
    const row = Math.floor((y + this.half) / FINE);
    const storey = Math.floor(z / FLOOR);
    if (storey >= this.storeysHigh || column < 0 || row < 0 || column >= this.across || row >= this.across) return false;
    return this.filled[(storey * this.across + row) * this.across + column] === 1;
  }

  /** The top of what is under a place, or the ground. */
  floorUnder(x: number, y: number, z: number): number {
    let storey = Math.floor(Math.max(0, z + 0.05) / FLOOR);
    while (storey > 0 && !this.isFilled(x, y, storey * FLOOR - 0.1)) storey--;
    return storey * FLOOR;
  }

  /** The top of the stone that goes up from a place. */
  topOver(x: number, y: number, z: number): number {
    let storey = Math.floor(Math.max(0, z - 0.05) / FLOOR);
    while (this.isFilled(x, y, storey * FLOOR + 0.1)) storey++;
    return storey * FLOOR;
  }

}

const WAYS = HEIGHTS.flatMap((up, j) => Array.from({ length: ROUND }, (_, i) => {
  const turn = ((i + j / HEIGHTS.length) / ROUND) * 2 * Math.PI;
  // Each height stands for a band of the sky, and the lowest band is the widest.
  return { x: Math.cos(turn) * Math.cos(up), y: Math.sin(turn) * Math.cos(up), z: Math.sin(up), weight: Math.cos(up) };
}));

/** The share of the sky, as it counts for a face that way, that is not hidden from a place. */
function skySeen(blocks: Blocks, px: number, py: number, pz: number, nx: number, ny: number, nz: number): number {
  let seen = 0;
  let all = 0;
  for (let i = 0; i < WAYS.length; i++) {
    const { x, y, z, weight: band } = WAYS[i];
    const facing = x * nx + y * ny + z * nz;
    const weight = band * (Math.max(0, facing) + 0.08);
    all += weight;
    if (facing < -0.15) continue;
    let isHidden = false;
    for (const far of STEPS) {
      const height = pz + z * far;
      if (height > blocks.highest) break;
      if (blocks.isFilled(px + x * far, py + y * far, height)) {
        isHidden = true;
        break;
      }
    }
    if (!isHidden) seen += weight;
  }
  return seen / all;
}

/** The ways a face can look, as far as the sky it sees goes: eight round, up and down. */
const FACINGS: (readonly [number, number, number])[] = [
  ...Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4), 0] as const), [0, 0, 1], [0, 0, -1],
];

/** Writes each outside corner's share of the sky's light, in place of all of it. */
export function shadeOutside(outside: readonly (readonly MeshData[])[], storeys: Storeys): void {
  const blocks = new Blocks(storeys);
  // Corners within a hand's breadth or two that face the same way see much the same sky, and looking is the slow part.
  const known = new Map<number, number>();
  for (const { material, positions, normals, light } of outside.flat()) {
    // A plant's leaves face every way, whatever its flat sheets do: it is lit as from above.
    const isPlant = material === 'Ledge plants' || material === 'Flowers' || material === 'Climbers';
    for (let i = 0; i < positions.length / 3; i++) {
      const x = positions[i * 3];
      const y = -positions[i * 3 + 2];
      const z = positions[i * 3 + 1] + (isPlant ? 0.3 : 0);
      const nx = isPlant ? 0 : normals[i * 4] / 127;
      const ny = isPlant ? 0 : -normals[i * 4 + 2] / 127;
      const nz = isPlant ? 1 : normals[i * 4 + 1] / 127;
      // From a little in front of the face, clear of its own block, whose edges are only as fine as the blocks are.
      const px = x + nx * 0.36;
      const py = y + ny * 0.36;
      const pz = z > -0.7 ? Math.max(0.05, z + nz * 0.1) : z + nz * 0.1;
      // Up, down, or the nearest of eight ways round.
      const facing = nz > 0.6 ? 8 : nz < -0.6 ? 9 : (Math.round(Math.atan2(ny, nx) / (Math.PI / 4)) + 8) % 8;
      const column = Math.round(px * 2) + 128;
      const row = Math.round(py * 2) + 128;
      const storey = Math.round(pz * 1.5);
      const key = ((column * 256 + row) * 128 + storey) * 10 + facing;
      let seen = known.get(key);
      if (seen === undefined) known.set(key, (seen = skySeen(blocks, px, py, pz, ...FACINGS[facing])));
      let share = THROWN_BACK + (1 - THROWN_BACK) * seen;
      if (Math.abs(nz) < 0.5) {
        if (z > -0.7) share *= near(z - blocks.floorUnder(px, py, z), FOOT);
        const under = blocks.topOver(x - nx * 0.36, y - ny * 0.36, z) - LEDGE_DEEP - z;
        if (under > -0.01) share *= near(under, LEDGE);
      }
      share *= LOW.share + (1 - LOW.share) * Math.min(1, Math.max(0, z) / LOW.until);
      light[i * 4 + 3] = Math.round(255 * Math.min(1, Math.max(DARKEST, share)));
    }
  }
}
