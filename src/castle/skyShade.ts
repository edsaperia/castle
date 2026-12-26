// How much of the sky's soft light gets to each corner of the castle's outside, worked out once when it is made: less at
// the foot of a wall, in a corner between two, under a ledge or an arch, and in a narrow court.
import { FLOOR } from './measures';
import type { MeshData } from './meshData';
import { isBuilt, type Storeys } from './storeys';

/** The castle as blocks: this fine in plan, and a storey high. */
const FINE = 0.3;
/** Ways looked in: this many round, at each of these heights above level, in radians. */
const ROUND = 12;
const HEIGHTS = [0.12, 0.5, 1.05];
const FURTHEST = 16;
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

  constructor(storeys: Storeys) {
    this.half = storeys.plan.footprint.radius + 3;
    this.across = Math.ceil((this.half * 2) / FINE);
    this.storeysHigh = storeys.highest + 1;
    this.filled = new Uint8Array(this.across * this.across * this.storeysHigh);
    for (let row = 0; row < this.across; row++) {
      for (let column = 0; column < this.across; column++) {
        const cell = storeys.cellAt((column + 0.5) * FINE - this.half, (row + 0.5) * FINE - this.half);
        if (!cell) continue;
        for (let floor = 1; floor <= storeys.highest; floor++) if (isBuilt(storeys.at(floor, cell))) this.filled[((floor - 1) * this.across + row) * this.across + column] = 1;
      }
    }
  }

  isFilled(x: number, y: number, z: number): boolean {
    if (z < 0) return true;
    const [column, row, storey] = [Math.floor((x + this.half) / FINE), Math.floor((y + this.half) / FINE), Math.floor(z / FLOOR)];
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

  get highest() { return this.storeysHigh * FLOOR; }
}

const WAYS = HEIGHTS.flatMap((up, j) => Array.from({ length: ROUND }, (_, i) => {
  const turn = ((i + j / HEIGHTS.length) / ROUND) * 2 * Math.PI;
  // Each height stands for a band of the sky, and the lowest band is the widest.
  return { x: Math.cos(turn) * Math.cos(up), y: Math.sin(turn) * Math.cos(up), z: Math.sin(up), weight: Math.cos(up) };
}));

function shareAt(blocks: Blocks, x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
  // From a little in front of the face, clear of its own block, whose edges are only as fine as the blocks are.
  const [px, py, pz] = [x + nx * 0.36, y + ny * 0.36, Math.max(0.05, z + nz * 0.1)];
  let [seen, all] = [0, 0];
  for (const way of WAYS) {
    const facing = way.x * nx + way.y * ny + way.z * nz;
    const weight = way.weight * (Math.max(0, facing) + 0.08);
    all += weight;
    if (facing < -0.15) continue;
    let isHidden = false;
    for (let far = FINE; far < FURTHEST; far += Math.max(FINE, far * 0.22)) {
      const height = pz + way.z * far;
      if (height > blocks.highest) break;
      if (blocks.isFilled(px + way.x * far, py + way.y * far, height)) {
        isHidden = true;
        break;
      }
    }
    if (!isHidden) seen += weight;
  }
  let share = THROWN_BACK + (1 - THROWN_BACK) * (seen / all);
  if (Math.abs(nz) < 0.5) {
    share *= near(z - blocks.floorUnder(px, py, z), FOOT);
    const under = blocks.topOver(x - nx * 0.36, y - ny * 0.36, z) - LEDGE_DEEP - z;
    if (under > -0.01) share *= near(under, LEDGE);
  }
  return Math.max(DARKEST, share * (LOW.share + (1 - LOW.share) * Math.min(1, Math.max(0, z) / LOW.until)));
}

/** Writes each outside corner's share of the sky's light, in place of all of it. */
export function shadeOutside(outside: readonly (readonly MeshData[])[], storeys: Storeys): void {
  const blocks = new Blocks(storeys);
  // Faces share their corners' places, and there are far fewer places than corners.
  const known = new Map<string, number>();
  for (const { material, positions, normals, light } of outside.flat()) {
    // A plant's leaves face every way, whatever its flat sheets do: it is lit as from above.
    const isPlant = material === 'Ledge plants';
    for (let i = 0; i < positions.length / 3; i++) {
      const [x, y, z] = [positions[i * 3], -positions[i * 3 + 2], positions[i * 3 + 1]];
      const [nx, ny, nz] = isPlant ? [0, 0, 1] : [normals[i * 4] / 127, -normals[i * 4 + 2] / 127, normals[i * 4 + 1] / 127];
      const key = `${Math.round(x * 16)},${Math.round(y * 16)},${Math.round(z * 16)},${Math.round(nx * 4)},${Math.round(ny * 4)},${Math.round(nz * 4)}`;
      let share = known.get(key);
      if (share === undefined) known.set(key, (share = shareAt(blocks, x, y, isPlant ? z + 0.3 : z, nx, ny, nz)));
      light[i * 4 + 3] = Math.round(255 * Math.min(1, share));
    }
  }
}
