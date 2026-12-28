// Dog's things in the castle through a heist (#94): where the crates and sacks stand, from the heist's start until Dog moves
// them and after, the plates and the grille, and the ways they shut, which nobody walks through. Plain data.
import type { ShutWay } from '../castle/shutWays';
import type { DogsWork } from './dogsWork';
import type { CellState } from '../minigames/push/cells';

/** Dog's things on the castle's own cells, where they stand now. */
export interface DogsThings {
  readonly crates: readonly { x: number; y: number; z: number }[];
  readonly sacks: readonly { x: number; y: number; z: number }[];
  /** Which way they stand square to, as a turn about the upright. */
  readonly yaw: number;
  readonly plates: readonly { readonly at: { x: number; y: number; z: number }; readonly held: boolean }[];
  /** The grille the plate lifts: the middle of its doorway's foot, the way across it, the doorway, and whether it is up. */
  readonly grille?: { readonly at: { x: number; y: number; z: number }; readonly yaw: number; readonly way: { width: number; springing: number; top: number }; readonly isUp: boolean };
  /** While the push is played, which draws them itself. */
  readonly isHidden: boolean;
}

/** A crate or a pair of sacks is so wide and so high, in grid units, as Dog's push draws them. */
const THING = { wide: 1.1, high: 0.7 };
/** A grille is so thick. */
const GRILLE_THICK = 0.12;

/** The things standing as a state has them; `floors` is the height of the floor at each of the board's cells. */
export function dogsThingsAt(work: DogsWork, floors: readonly number[], yaw: number, state: CellState, isHidden = false): DogsThings {
  const at = (cell: number) => ({ x: work.board.cells[cell].x, y: floors[cell], z: work.board.cells[cell].z });
  const isUp = work.board.plates.length > 0 && work.board.plates.every((plate) => state.crates.includes(plate));
  return {
    crates: state.crates.map(at), sacks: state.sacks.map(at), yaw,
    plates: work.board.plates.map((plate) => ({ at: at(plate), held: state.crates.includes(plate) })),
    ...(work.grille && { grille: { at: work.grille.at, yaw: work.grille.yaw, way: work.grille.way, isUp } }),
    isHidden,
  };
}

/** The ways they shut: each thing, square to the board, and the grille while it is down. */
export function dogsShutWays(things: DogsThings): ShutWay[] {
  const [c, s] = [Math.cos(things.yaw), Math.sin(things.yaw)];
  const ways: ShutWay[] = [...things.crates, ...things.sacks].map(({ x, y, z }) => ({ at: [x, -z, y], out: [-s, c], half: THING.wide / 2, high: THING.high, thick: THING.wide, wants: 'dog', stuff: 'wood' }));
  const { grille } = things;
  if (grille && !grille.isUp) {
    ways.push({ at: [grille.at.x, -grille.at.z, grille.at.y], out: [-Math.sin(grille.yaw), Math.cos(grille.yaw)], half: grille.way.width / 2, high: grille.way.top, thick: GRILLE_THICK });
  }
  return ways;
}
