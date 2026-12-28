// The long shot put together (#276, docs/LONG_SHOT.md) on the lock's own rules: the lute lies on its back on the
// parapet, neck towards Fox, and its straps hold three places, for the skis across its belly, the coil of line by the
// pegs and the bottle beside the neck. Mouse puts those three in; when it is full, Fox puts the umbrella in along the
// neck, where the lock has its bolt. One hand-made `Puzzle`, which `startFit` plays as it plays any lock. Plain data.
import type { Round } from '../../frame';
import { shapeOf, turnedOnce, type FitPiece, type Place, type Puzzle, type Shape } from '../cut';

/** One of the lute's squares is so many metres across, on the parapet: the skis, 1.7 m, are nine of them. */
export const CROSSBOW_SQUARE = 0.19;

/**
 * The lute and its places, seen from above with Fox below: x to the right, y away from Fox. Rows are drawn top first,
 * as in `hollows.ts`. The lute itself is not in the hollow: its belly is the three squares by three in the middle, and
 * its neck the one square below that.
 */
const PLACES = [
  '◢███████◣', // the skis, across the belly, their tips curling forward
  '·········',
  '·········',
  '·········',
  '··◢◣·█···', // the coil of line by the pegs, and the bottle beside the neck
  '··◥◤·◥···',
] as const;

/** Where the lute's belly and neck lie, in the same squares, for its drawing. */
export const LUTE_ON_GRID = { belly: { x: 3, y: 2, wide: 3, high: 3 }, neck: { x: 4, y: 0, high: 2 } } as const;

/** Each piece as it fits its place, and how it lies on the tray: as it was carried. */
const PIECES: readonly { readonly name: CrossbowPiece; readonly rows: readonly string[]; readonly home: { x: number; y: number }; readonly lies: number }[] = [
  // Upright, as they leant by the harbour's door: one tap lays them across.
  { name: 'skis', rows: ['◢███████◣'], home: { x: 0, y: 5 }, lies: 3 },
  { name: 'line', rows: ['◢◣', '◥◤'], home: { x: 2, y: 0 }, lies: 0 },
  // Neck away from Fox, as it stood on the table: two taps.
  { name: 'bottle', rows: ['█', '◥'], home: { x: 5, y: 0 }, lies: 2 },
];

export type CrossbowPiece = 'skis' | 'line' | 'bottle';
/** The pieces in the puzzle's order. */
export const CROSSBOW_PIECES: readonly CrossbowPiece[] = PIECES.map(({ name }) => name);

const turnsOf = (first: Shape): FitPiece['turned'] => {
  const second = turnedOnce(first);
  const third = turnedOnce(second);
  return [first, second, third, turnedOnce(third)];
};

/**
 * The puzzle, the same for every castle. It is played as the lock's round 2 whatever the heist's round, so the pieces
 * lie turned as they were carried and a tap turns them, and its par is that round's. Three pieces, each fitting only its
 * own place, give one way to fill it.
 */
export function crossbowPuzzle(seed = 0): Puzzle {
  const round: Round = 2;
  const pieces = PIECES.map(({ rows, home, lies }): FitPiece => {
    const turned = turnsOf(shapeOf(rows));
    const at: Place = { ...home, turn: 0 };
    return { turned, area: turned[0].quarters.length / 4, home: at, turn: lies };
  });
  return { round, seed, hollow: shapeOf(PLACES), pieces };
}
