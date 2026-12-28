// Dog's topple (docs/TOPPLE.md), as plain numbers: tall things on a floor of squares, each of which falls the way it faces,
// however it is struck, and strikes the first that stands within its reach. One struck in the face only rocks. The barricade
// over the way out gives when the last of a run comes down on it with enough of them before. No drawing here.
import { AHEAD, backOf, next, WAYS, type Way } from '../push/puzzle';
import { PIECES, type PieceKind } from './measures';

export interface Hall {
  readonly width: number;
  readonly height: number;
  /** For each square, 1 if it is floor: what is not is stone, or a bust on its plinth. */
  readonly open: Uint8Array;
  /** The way out, at the edge of a square, and how many must come down in one run to break it. */
  readonly door: { readonly square: number; readonly way: Way; readonly weight: number };
}
export interface Piece { readonly square: number; readonly kind: PieceKind; readonly way: Way; readonly isDown: boolean }

/** One fall of a run: which piece, how many squares it lies over, and what it struck: another, the barricade, stone, or nothing. */
export interface Fall { readonly piece: number; readonly way: Way; readonly over: number; readonly struck: number | 'door' | 'stone' | undefined }
/** How it ended: the barricade broke or held, one was struck in the face, or there was nothing in reach. */
export type RunEnd = 'burst' | 'held' | 'face' | 'short';
export interface Cascade { readonly falls: readonly Fall[]; readonly end: RunEnd; /** The one that was struck in the face. */ readonly rocks?: number; readonly pieces: readonly Piece[] }

/** What comes of striking a piece from a way. */
export function cascade(hall: Hall, pieces: readonly Piece[], first: number, from: Way): Cascade {
  const now = pieces.map((piece) => ({ ...piece }));
  const falls: Fall[] = [];
  let [own, struckFrom] = [first, from];
  for (;;) {
    const piece = now[own];
    if (piece.way === backOf(struckFrom)) return { falls, end: 'face', rocks: own, pieces: now };
    piece.isDown = true;
    const fall = fallOf(hall, now, piece);
    falls.push({ piece: own, way: piece.way, ...fall });
    if (fall.struck === 'door') return { falls, end: falls.length >= hall.door.weight ? 'burst' : 'held', pieces: now };
    if (typeof fall.struck !== 'number') return { falls, end: 'short', pieces: now };
    [own, struckFrom] = [fall.struck, piece.way];
  }
}

/** How far one lies as it falls, and what it strikes. */
function fallOf(hall: Hall, pieces: readonly Piece[], { square, kind, way }: Piece): Pick<Fall, 'over' | 'struck'> {
  const { reach } = PIECES[kind];
  let at = square;
  for (let over = 1; over <= reach; over++) {
    if (at === hall.door.square && way === hall.door.way) return { over: reach, struck: 'door' };
    const ahead = next(hall, at, way);
    if (ahead < 0 || !hall.open[ahead]) return { over: over - 1, struck: 'stone' };
    const struck = pieces.findIndex((one) => one.square === ahead && !one.isDown);
    if (struck >= 0) return { over: reach, struck };
    at = ahead;
  }
  return { over: reach, struck: undefined };
}

export const standsAt = (pieces: readonly Piece[], square: number): number => pieces.findIndex((one) => one.square === square && !one.isDown);

/** The squares she can walk to: over what has come down, and not through what stands. */
export function walkable(hall: Hall, pieces: readonly Piece[], from: number): Uint8Array {
  const seen = new Uint8Array(hall.open.length);
  const queue = [from];
  seen[from] = 1;
  for (let k = 0; k < queue.length; k++) for (const way of WAYS) {
    const to = next(hall, queue[k], way);
    if (to >= 0 && hall.open[to] && !seen[to] && standsAt(pieces, to) < 0) {
      seen[to] = 1;
      queue.push(to);
    }
  }
  return seen;
}

/** Quarter turns, all the one way round, from one way to another. */
export const turnsFrom = (from: Way, to: Way): number => (to - from + 4) % 4;

export interface Plan { /** Which way each of the run is to face, in the order they fall. */ readonly run: readonly { readonly piece: number; readonly way: Way }[]; readonly turns: number; /** The way she rams the first of them. */ readonly ram: Way }

/** The run that breaks the way out for the fewest turns, of those she can get at from where she is; undefined if there is none. */
export function solve(hall: Hall, pieces: readonly Piece[], dog: number, looks = 60_000): Plan | undefined {
  const reach = walkable(hall, pieces, dog);
  const canStand = (square: number) => square >= 0 && reach[square] === 1;
  const isAt = pieces.map(({ square, isDown }) => !isDown && WAYS.some((way) => canStand(next(hall, square, way))));
  const now = pieces.map((piece) => ({ ...piece }));
  let best: Plan | undefined;
  let looked = 0;
  const run: { piece: number; way: Way }[] = [];
  const go = (own: number, from: Way, turns: number, ram: Way) => {
    if (++looked > looks) return;
    const piece = now[own];
    const was = piece.way;
    for (const way of WAYS) {
      const cost = turns + turnsFrom(was, way);
      if (way === backOf(from) || (best && cost >= best.turns) || (way !== was && !isAt[own])) continue;
      [piece.way, piece.isDown] = [way, true];
      run.push({ piece: own, way });
      const { struck } = fallOf(hall, now, piece);
      if (struck === 'door') { if (run.length >= hall.door.weight) best = { run: [...run], turns: cost, ram }; }
      else if (typeof struck === 'number') go(struck, way, cost, ram);
      run.pop();
      [piece.way, piece.isDown] = [was, false];
    }
  };
  pieces.forEach(({ square, isDown }, i) => {
    if (isDown) return;
    // She rams it from any side she can stand on: it falls the way it faces, but never on to her.
    for (const way of WAYS) if (canStand(next(hall, square, backOf(way)))) go(i, way, 0, way);
  });
  return best;
}

/** The square so many beyond another, or -1. */
export const beyond = ({ width, height }: Pick<Hall, 'width' | 'height'>, square: number, way: Way, by: number): number => {
  const [column, row] = [square % width + AHEAD[way][0] * by, Math.floor(square / width) + AHEAD[way][1] * by];
  return column < 0 || row < 0 || column >= width || row >= height ? -1 : row * width + column;
};
