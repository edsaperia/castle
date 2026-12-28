// What hangs on the castle's walls already, for a shield that is hung there beside it and never over it. Plain data.
import type { DressedCastle } from '../../castle/dressCastle';
import type { Vec } from '../../play/vec';
import { frameOf } from '../../castle/halfWall';
import { HALF_WALL } from '../../castle/measures';
import { metres } from '../../scale';

/** Whether a round of so large, against a wall, would be over something that hangs or burns on it, or a window. */
export type IsTaken = (at: Vec, size: number) => boolean;
/** Between the two, and how far out from the wall something still counts as on it. */
const [BETWEEN, OFF] = [metres(0.12), metres(0.7)] as const;
const TORCH = metres(0.3);

const known = new WeakMap<object, IsTaken>();
export function takenIn({ furnishings: { models, pieces }, lamps, windows, storeys }: Pick<DressedCastle, 'furnishings' | 'lamps' | 'windows' | 'storeys'>): IsTaken {
  const before = known.get(pieces);
  if (before) return before;
  // A window's middle, and the way that it looks in.
  const open = windows.map(({ cell, side: i, width, foot, top }) => {
    const side = storeys.cells.get(cell)!.sides[i];
    const { at, length } = frameOf(side.from, side.to, 0);
    const [[x, y], [ix, iy]] = [at(length / 2, HALF_WALL, 0), at(length / 2, HALF_WALL + 1, 0)];
    return { x, y, foot, wide: width / 2, high: top - foot, out: [ix - x, iy - y] as const };
  });
  const all = pieces.map(({ model, at: [x, y, z], facing }) => ({ x, y, foot: z, wide: models[model].width / 2, high: models[model].length, out: [Math.cos(facing), Math.sin(facing)] as const })).concat(open);
  const burning = lamps.filter(({ kind }) => kind === 'Wall torch' || kind === 'Fireplace').map(({ light: [x, y, z], kind }) => ({ x, y, z, off: kind === 'Fireplace' ? metres(1.2) : TORCH }));
  const isTaken: IsTaken = (at, size) => all.some(({ x, y, foot, wide, high, out: [ox, oy] }) => {
    const [dx, dy] = [at.x - x, -at.z - y];
    return Math.abs(dx * ox + dy * oy) < OFF && Math.abs(dy * ox - dx * oy) < wide + size + BETWEEN && at.y + size + BETWEEN > foot && at.y - size - BETWEEN < foot + high;
  }) || burning.some(({ x, y, z, off }) => Math.hypot(at.x - x, -at.z - y) < size + off && Math.abs(at.y - z) < size + off);
  known.set(pieces, isTaken);
  return isTaken;
}
