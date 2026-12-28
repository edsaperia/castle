// A run of pipe on a wall, as plain data: pieces on the squares of a panel, straight or bent, each turned by quarters. Water
// comes in over the panel, goes from piece to piece as far as their ends meet, and out at the foot: to the fountain, or at
// the goose. Nothing here knows of a castle, a drawing or a browser.
import { createRng, type Rng } from '../../rng';
import type { Round } from '../frame';
import { reachFrom } from '../reach';
import { COURSES, PANEL } from './measures';

export type PieceKind = 'straight' | 'bend';
/** Up, right, down and left, as one sees the panel. */
export type Side = 0 | 1 | 2 | 3;
export type Outlet = 'fountain' | 'goose';

export interface Course {
  readonly round: Round;
  readonly seed: number;
  /** The piece on each square, by rows from the foot up and from the left; none where the stone is bare. */
  readonly pieces: readonly (PieceKind | undefined)[];
  /** The columns that the water comes in at, over the panel, and where it goes out under it. */
  readonly source: number;
  readonly outlets: Readonly<Record<Outlet, number>>;
  /** How many quarters each piece is turned, with the clock: as it is found, running to the fountain, and one way of having it run to the goose. */
  readonly found: Turns;
  readonly answer: Turns;
}
export type Turns = readonly number[];

const { across, up } = PANEL;
export const squareAt = (column: number, row: number): number | undefined => (column < 0 || column >= across || row < 0 || row >= up ? undefined : row * across + column);
export const placeOf = (square: number): { column: number; row: number } => ({ column: square % across, row: Math.floor(square / across) });
const STEPS = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;
const beyond = (square: number, side: Side) => { const { column, row } = placeOf(square); return squareAt(column + STEPS[side][0], row + STEPS[side][1]); };
const opposite = (side: Side) => ((side + 2) % 4) as Side;

const aSide = (turns: number) => (((turns % 4) + 4) % 4) as Side;
/** The two sides a piece is open to. Unturned, a straight one goes from top to foot, and a bend from the top to the right. */
export const openTo = (kind: PieceKind, turns: number): readonly [Side, Side] => [aSide(turns), aSide(turns + (kind === 'straight' ? 2 : 1))];
/** The turns that look the same come round again after so many. */
export const turnsOf = (kind: PieceKind): number => (kind === 'straight' ? 2 : 4);

export interface Flow {
  /** The squares that water gets to, one after the other. */
  readonly squares: readonly number[];
  /** Where it comes out: at one of the outlets, or at the side of the last square, against stone or a piece that is turned away. */
  readonly out: Outlet | undefined;
  readonly last: { readonly square: number; readonly side: Side } | undefined;
}

export function flowOf({ pieces, source, outlets }: Pick<Course, 'pieces' | 'source' | 'outlets'>, turns: Turns): Flow {
  const sides = (square: number): readonly Side[] => { const kind = pieces[square]; return kind ? openTo(kind, turns[square]) : []; };
  const first = squareAt(source, up - 1)!;
  if (!sides(first).includes(0)) return { squares: [], out: undefined, last: undefined };
  const { order } = reachFrom(pieces.length, first, (one, other) => sides(one).some((side) => beyond(one, side) === other && sides(other).includes(opposite(side))));
  const square = order.at(-1)!;
  // It came in by one end, and is at the other: the end that no square before it has.
  const before = order.at(-2);
  const side = sides(square).find((one) => (before === undefined ? one !== 0 : beyond(square, one) !== before))!;
  const out = side === 2 && placeOf(square).row === 0 ? (Object.keys(outlets) as Outlet[]).find((one) => outlets[one] === placeOf(square).column) : undefined;
  return { squares: order, out, last: { square, side } };
}

/** The fewest taps from some turns to others that look the same or better: each a quarter with the clock. */
export const tapsBetween = ({ pieces }: Pick<Course, 'pieces'>, from: Turns, to: Turns): number =>
  pieces.reduce((sum, kind, k) => sum + (kind ? (((to[k] - from[k]) % turnsOf(kind)) + turnsOf(kind)) % turnsOf(kind) : 0), 0);

/** A way over the panel from the source to a column at its foot, that never crosses itself and is so many squares long. */
function wander(rng: Rng, source: number, to: number, [least, most]: readonly [number, number]): number[] | undefined {
  const way = [squareAt(source, up - 1)!];
  while (way.length <= most) {
    const at = way.at(-1)!;
    const { column, row } = placeOf(at);
    if (row === 0 && column === to && way.length >= least) return way;
    const next = ([1, 2, 3, 0] as Side[]).map((side) => beyond(at, side)).filter((one): one is number => one !== undefined && !way.includes(one));
    if (!next.length) return undefined;
    way.push(next[Math.floor(rng() * next.length)]);
  }
  return undefined;
}

/** The pieces that a way takes, and how each is turned for it. */
function piecesFor(way: readonly number[]): { square: number; kind: PieceKind; turns: number }[] {
  return way.map((square, i) => {
    const sideTo = (other: number | undefined, otherwise: Side) => (other === undefined ? otherwise : ([0, 1, 2, 3] as Side[]).find((side) => beyond(square, side) === other)!);
    const [a, b] = [sideTo(way[i - 1], 0), sideTo(way[i + 1], 2)];
    if (opposite(a) === b) return { square, kind: 'straight', turns: a % 2 };
    return { square, kind: 'bend', turns: (a + 1) % 4 === b ? a : b };
  });
}

/** The pipes for a round and a seed: as they are found they run to the fountain, and they can be turned to run to the goose, who may be there already, under a column of her own. */
export function layCourse(round: Round, seed: number, gooseAt?: number): Course {
  const { source, fountain } = PANEL;
  const { goose: gooses, toFountain, toGoose, taps: [least, most], spare } = COURSES[round];
  const rng = createRng((seed * 3571 + round * 257) ^ 0x51d);
  for (;;) {
    const drawn = gooses[Math.floor(rng() * gooses.length)];
    const goose = gooseAt ?? drawn;
    const [one, other] = [wander(rng, source, fountain, toFountain), wander(rng, source, goose, toGoose)].map((way) => way && piecesFor(way));
    if (!one || !other) continue;
    // Where both ways go over a square, one piece has to do for both.
    if (one.some(({ square, kind }) => other.some((own) => own.square === square && own.kind !== kind))) continue;
    const pieces: (PieceKind | undefined)[] = Array.from({ length: across * up }, () => undefined);
    const found = pieces.map(() => 0);
    for (const { square, kind } of [...one, ...other]) [pieces[square], found[square]] = [kind, Math.floor(rng() * turnsOf(kind))];
    const bare = [...pieces.keys()].filter((square) => !pieces[square]).map((square) => ({ square, order: rng() })).sort((a, b) => a.order - b.order);
    for (const { square } of bare.slice(0, spare)) { pieces[square] = rng() < 0.6 ? 'bend' : 'straight'; found[square] = Math.floor(rng() * turnsOf(pieces[square])); }
    const answer = [...found];
    for (const { square, turns } of one) found[square] = turns;
    for (const { square } of one) answer[square] = found[square];
    for (const { square, turns } of other) answer[square] = turns;
    const course: Course = { round, seed, pieces, source, outlets: { fountain, goose }, found, answer };
    const taps = tapsBetween(course, found, answer);
    if (taps < least || taps > most || flowOf(course, found).out !== 'fountain' || flowOf(course, answer).out !== 'goose') continue;
    return course;
  }
}
