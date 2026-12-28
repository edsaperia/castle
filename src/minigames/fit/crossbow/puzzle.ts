// The long shot put together (#276, docs/LONG_SHOT.md) on the lock's own rules. The lute lies on its back on the roof,
// neck towards Fox, and what each piece fits is seen on the lute itself: two straps across its belly, one for each ski;
// a hook at its pegs for the line; a cradle on its neck for the bottle. Mouse puts the four in; Dog winds it; Fox puts
// the umbrella in last. One hand-made `Puzzle`, which `startFit` plays as it plays any lock. Plain data.
import type { Round } from '../../frame';
import { shapeOf, turnedOnce, type FitPiece, type Place, type Puzzle, type Shape } from '../cut';

/** One of the puzzle's squares is so many metres across on the roof. */
export const CROSSBOW_SQUARE = 0.12;

/**
 * Where the pieces go, seen from above with Fox below: x to the right, y away from Fox, rows drawn top first as in
 * `hollows.ts`. The columns run from 0.78 m left of the lute's middle to 0.78 m right of it, and the rows from 0.3 m in
 * front of its belly's middle to 0.78 m behind it. These places are not drawn: the lute's own straps, hook and cradle
 * show them, and the piece in the paws shows faintly where it goes. Each ski's place is where it lies in the bow, its
 * middle 0.48 m out to its own side (it springs the last 0.07 m), so that it is let go where it is seen to go (#342: the
 * first two fresh players let them go there, and were refused).
 */
const PLACES = [
  '◢████···████◣', // the two skis across the front of the belly, each out to its own side
  '·············',
  '·············',
  '·······█·····', // the bottle in its cradle beside the neck, foot forward
  '·······█·····',
  '·······◥·····',
  '·············',
  '·····◢◣······', // the coil of line on the hook at the pegs
  '·····◥◤······',
] as const;

/**
 * How large each piece is drawn, lying as it fits, in metres (props/longShot.ts): a ski tail to tip, nearly three and a
 * half times its strap's five squares, and no wider than one; and the coil of line, 0.37 m round, half as large again as
 * its hook's two squares. The bottle is drawn no larger than its cradle's squares.
 */
export const DRAWN = { ski: { wide: 1.74, high: 0.12 }, line: { wide: 0.37, high: 0.37 } } as const;

/** The lute's belly's middle, in the puzzle's squares from its lowest and leftmost corner. */
export const LUTE_MIDDLE = { x: 6.5, y: 6.5 } as const;

export type CrossbowPiece = 'left ski' | 'right ski' | 'line' | 'bottle';

/** Each piece as it fits its place, where that is, and how it lies on the tray: as it was carried. */
const PIECES: readonly { readonly name: CrossbowPiece; readonly rows: readonly string[]; readonly home: { x: number; y: number }; readonly lies: number; readonly drawn?: { wide: number; high: number } }[] = [
  // Upright, as they leant by the harbour's door: one tap lays each across, its tip to its own side.
  // Taken anywhere along them, and laid with room for all of them (#382: a fresh player touched their ends, and nothing).
  { name: 'left ski', rows: ['◢████'], home: { x: 0, y: 8 }, lies: 3, drawn: DRAWN.ski },
  { name: 'right ski', rows: ['████◣'], home: { x: 8, y: 8 }, lies: 3, drawn: DRAWN.ski },
  { name: 'line', rows: ['◢◣', '◥◤'], home: { x: 5, y: 0 }, lies: 0, drawn: DRAWN.line },
  // Neck away from Fox, as it stood on the table: two taps.
  { name: 'bottle', rows: ['█', '█', '◥'], home: { x: 7, y: 3 }, lies: 2 },
];

/** The pieces in the puzzle's order. */
export const CROSSBOW_PIECES: readonly CrossbowPiece[] = PIECES.map(({ name }) => name);

const turnsOf = (first: Shape): FitPiece['turned'] => {
  const second = turnedOnce(first);
  const third = turnedOnce(second);
  return [first, second, third, turnedOnce(third)];
};

/**
 * The puzzle, the same for every castle. It is played as the lock's round 2 whatever the heist's round, so the pieces
 * lie turned as they were carried and a tap turns them, and its par is that round's. Four pieces, each fitting only its
 * own place, give one way to fill it. `clear` is how far the floor is clear to each side of the lute's middle, in metres.
 */
export function crossbowPuzzle(seed = 0, clear?: { readonly left: number; readonly right: number }): Puzzle {
  const round: Round = 2;
  const pieces = PIECES.map(({ rows, home, lies, drawn }): FitPiece => {
    const turned = turnsOf(shapeOf(rows));
    const at: Place = { ...home, turn: 0 };
    return { turned, area: turned[0].quarters.length / 4, home: at, turn: lies, ...(drawn && { drawn: { wide: drawn.wide / CROSSBOW_SQUARE, high: drawn.high / CROSSBOW_SQUARE } }) };
  });
  // The pieces are drawn larger than a finger: one is held where it was taken, and does not jump from under it (#382).
  // And where the roof is clear only so far to a side, they lie no further out than that (`clear`, in metres).
  const tray = clear && { left: clear.left / CROSSBOW_SQUARE, right: clear.right / CROSSBOW_SQUARE };
  return { round, seed, hollow: shapeOf(PLACES), pieces, isHeldWhereTaken: true, ...(tray && { tray }) };
}
