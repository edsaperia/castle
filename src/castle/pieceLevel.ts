// What the movement knows of the pieces that stand in a castle's rooms, besides their being solid (#220): the low ones that
// one may hop up onto from their floor, and the doors that stand open, with the corner behind each. Plain numbers, by a grid.
import { HOP_HEIGHT, STEP_HEIGHT } from '../player/measures';
import { createMeshLevel } from '../player/meshLevel';
import type { HopBox, Level, OpenLeaf, Pieces, Spiral } from '../player/level';
import type { DressedCastle } from './dressCastle';
import { bothLevels } from './bothLevels';
import { propsOf } from './features';
import { FLOOR } from './measures';
import { leafSolids } from './solids';

/** The grid's squares are so wide: wider than anything that is looked for in one. */
const SQUARE = 2;
const keyOf = (x: number, z: number) => `${Math.floor(x / SQUARE)} ${Math.floor(z / SQUARE)}`;

function grid<T>(things: readonly T[], spots: (thing: T) => readonly (readonly [number, number])[]): (x: number, z: number) => readonly T[] {
  const squares = new Map<string, T[]>();
  for (const thing of things) {
    for (const key of new Set(spots(thing).map(([x, z]) => keyOf(x, z)))) squares.set(key, [...(squares.get(key) ?? []), thing]);
  }
  const none: T[] = [];
  return (x, z) => {
    const found = new Set<T>();
    for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) for (const one of squares.get(keyOf(x + dx * SQUARE, z + dz * SQUARE)) ?? none) found.add(one);
    return found.size ? [...found] : none;
  };
}

/** Whose pieces are hopped onto: the furniture of rooms, and never railings, walkways or the stone of light wells. */
const HOPPED: ReadonlySet<string> = new Set(['furnishings', 'chapel', 'crypts', 'dungeon']);

/** Its spiral stairs, each from its lowest floor to its highest, as far as one goes without a break. */
export function spiralsOf({ storeys: { plan, cells } }: Pick<DressedCastle, 'storeys'>): Spiral[] {
  const found: Spiral[] = [];
  const turns = plan.stairs.filter(({ kind }) => kind === 'spiral').sort((one, other) => one.bottom.floor - other.bottom.floor);
  for (const { bottom, top } of turns) {
    const { centre: [x, y] } = cells.get(bottom.cell)!;
    const [foot, head] = [(bottom.floor - 1) * FLOOR, (top.floor - 1) * FLOOR];
    // One that goes on from the last; another in the same tower, with a floor between, is a stair of its own.
    const below = found.findIndex(({ at, head: ends }) => at[0] === x && at[1] === -y && ends === foot);
    if (below < 0) found.push({ at: [x, -y], foot, head, floor: FLOOR });
    else found[below] = { ...found[below], head };
  }
  return found;
}

/** The pieces of a dressed castle, in the drawing's coordinates (plan y is drawing -z). Nothing that can be knocked over is hopped onto. */
export function piecesOf(castle: DressedCastle): Pieces {
  const [hops, leaves]: [HopBox[], OpenLeaf[]] = [[], []];
  for (const { name, props } of propsOf(castle)) {
    for (const piece of props.pieces) {
      const { at: [x, y, base], facing, block, more = [], isLoose, leaf } = piece;
      const front = [Math.cos(facing), -Math.sin(facing)] as const;
      const left = [-Math.sin(facing), -Math.cos(facing)] as const;
      if (leaf && block) {
        const length = block.width;
        const side = leaf.hingeOnLeft ? 1 : -1;
        const middle = [x + front[0] * ((block.from + block.to) / 2), -y + front[1] * ((block.from + block.to) / 2)];
        leaves.push({ hinge: [middle[0] + left[0] * side * (length / 2), middle[1] + left[1] * side * (length / 2)], run: [-left[0] * side, -left[1] * side], length, wall: leaf.wallOnFront ? front : [-front[0], -front[1]], shuts: [leaf.shuts[0], -leaf.shuts[1]], base });
        continue;
      }
      if (isLoose || !HOPPED.has(name)) continue;
      for (const one of block ? [block, ...more] : more) {
        if (one.height <= STEP_HEIGHT || one.height > HOP_HEIGHT) continue;
        const [out, aside] = [(one.from + one.to) / 2, one.aside ?? 0];
        hops.push({ at: [x + front[0] * out + left[0] * aside, -y + front[1] * out + left[1] * aside], along: front, half: [(one.to - one.from) / 2, one.width / 2], base, top: base + one.height });
      }
    }
  }
  const hopsNear = grid(hops, ({ at }) => [at]);
  const leavesNear = grid(leaves, ({ hinge, run, length }) => [hinge, [hinge[0] + run[0] * length, hinge[1] + run[1] * length]]);
  return { hopsNear, leavesNear, spirals: spiralsOf(castle) };
}

/** A level that has none of the door leaves that stand open, with them; it can still be asked without. */
export function withLeaves(level: Level, castle: DressedCastle): Level {
  const leaves = leafSolids(castle);
  return leaves.length ? { ...bothLevels(level, createMeshLevel(leaves)), pastLeaves: level } : level;
}

/** A level that knows the pieces too. */
export const withPieces = (level: Level, pieces: Pieces): Level => ({
  surfaceBelow: (x, z, top, bottom) => level.surfaceBelow(x, z, top, bottom),
  nearest: (x, z, bottom, top, radius) => level.nearest(x, z, bottom, top, radius),
  ...(level.cast && { cast: level.cast.bind(level) }),
  ...(level.changing && { changing: level.changing.bind(level) }),
  ...(level.pastLeaves && { pastLeaves: level.pastLeaves }),
  pieces,
});
