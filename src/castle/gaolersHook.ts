// The crooked hook on the gaoler's belt (#263): where Fox comes alone to spring somebody, as at Mousehold, the keys of the jail
// hang there, and not on their board, and to have them he plays the steady paw (`src/minigames/paw/`). Plain data, from where
// the dungeon has the gaoler.
import { isInStone } from '../houses';
import { HOOK_UP, OUT } from '../minigames/paw/measures';
import type { Table } from '../minigames/paw/place';
import { bentWire, onWire } from '../minigames/paw/wire';
import type { CastleRecipe } from '../recipe/recipe';

/** Whether it is Fox who springs somebody, with nobody else of the crew there: a heist has a path for each of them. */
export const isSprungByFox = ({ frees, pathsToTopRoom }: Pick<CastleRecipe, 'frees' | 'pathsToTopRoom'>): boolean => frees !== null && pathsToTopRoom === 1;

/** The first round of it: the jail ends a heist's first. */
const ROUND = 1;
interface Seated { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number }

/** The steady paw behind him, as far from the wall that he faces as any sleeper of it sits; nothing where he is on his feet, or there is nobody. */
export function gaolersHook({ recipe, seed }: { readonly recipe: Pick<CastleRecipe, 'frees' | 'pathsToTopRoom' | 'house'>; readonly seed: number }, { room, gaoler, hasTable }: { readonly room: string; readonly gaoler: Seated; readonly hasTable: boolean }): Table | undefined {
  if (!isSprungByFox(recipe) || !hasTable || !isInStone(recipe.house)) return undefined;
  const out = { x: Math.sin(gaoler.yaw), z: Math.cos(gaoler.yaw) };
  return { round: ROUND, seed: seed * 31 + 11, room, wall: { x: gaoler.x - out.x * OUT.guard, y: gaoler.y, z: gaoler.z - out.z * OUT.guard }, out, takes: 'the jail’s keys' };
}

/** Where the ring hangs on it, in its first dip: the top of the ring, and facing whoever stands behind him. */
export function keysOnHook({ round, seed, wall, out }: Table): Seated {
  const wire = bentWire(round, seed);
  const { x, y } = onWire(wire, wire.dips[0]);
  return { x: wall.x + out.x * OUT.hook + out.z * x, y: wall.y + HOOK_UP + y, z: wall.z + out.z * OUT.hook - out.x * x, yaw: Math.atan2(out.x, out.z) + Math.PI };
}
