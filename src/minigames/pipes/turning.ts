// A finger on the pipes: a tap turns the pipe under it a quarter with the clock, and a drag takes it round with the finger,
// either way, from quarter to quarter. Plain data.
import { placeOf, squareAt } from './course';
import { DRAG } from './measures';

/** A place on the panel, in squares from its left and from its foot. */
export interface OnSquares { readonly column: number; readonly row: number }
export const squareOn = ({ column, row }: OnSquares): number | undefined => squareAt(Math.floor(column), Math.floor(row));

export interface Finger {
  readonly square: number;
  /** How the pipe was turned as it was taken hold of. */
  readonly from: number;
  /** How far round it has been taken since, in quarters with the clock. */
  readonly round: number;
  readonly at: OnSquares;
  /** It has gone too far for a tap. */
  readonly isDrag: boolean;
}
export const takeHold = (square: number, from: number, at: OnSquares): Finger => ({ square, from, round: 0, at, isDrag: false });

/** The same finger, moved: it goes round the middle of the pipe, or, too near that to tell, as if it were over it. */
export function moved(finger: Finger, to: OnSquares): Finger {
  const { column, row } = placeOf(finger.square);
  const [x, y] = [finger.at.column - column - 0.5, finger.at.row - row - 0.5];
  const far = Math.hypot(x, y);
  const [ax, ay, arm] = far < DRAG.near ? [0, DRAG.near, DRAG.near] : [x, y, far];
  const [dx, dy] = [to.column - finger.at.column, to.row - finger.at.row];
  const round = finger.round + ((ay * dx - ax * dy) / (arm * arm)) / (Math.PI / 2);
  return { ...finger, round, at: to, isDrag: finger.isDrag || Math.abs(round) > DRAG.begins };
}
/** The quarter that it goes home to: the next one from a little before half way, so that a short drag is enough. */
export const quarterOf = ({ from, round }: Finger): number => from + Math.sign(round) * Math.floor(Math.abs(round) + 1 - DRAG.goesOn);
