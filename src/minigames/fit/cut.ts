// Cuts a shape into pieces by a seed, and finds the ways to fill it with them. The shape lies on squares, each of four
// quarters that meet in its middle, so that pieces may have slanting sides and still fit after a quarter turn. Plain data.
import { createRng, type Rng } from '../../rng';
import type { Round } from '../frame';
import { HOLLOWS } from './hollows';
import { FIT, MOST_WAYS, PIECE, type FitRound } from './measures';

/** One quarter of a square: x to the right, y up, and which side of the square it is on: 0 below, 1 right, 2 above, 3 left. */
export interface Quarter { readonly x: number; readonly y: number; readonly side: number }
export type At = readonly [x: number, y: number];

/** A shape as it lies: its squares counted from its lowest and leftmost. */
export interface Shape { readonly wide: number; readonly high: number; readonly quarters: readonly Quarter[] }
/** Where a piece lies in the hollow: its lowest and leftmost square, and how many quarter turns clockwise it has been given. */
export interface Place { readonly x: number; readonly y: number; readonly turn: number }

export interface FitPiece {
  /** The piece in each of its four quarter turns, clockwise. */
  readonly turned: readonly [Shape, Shape, Shape, Shape];
  /** In squares. */
  readonly area: number;
  /** Where it was cut from. */
  readonly home: Place;
  /** How it lies at first. */
  readonly turn: number;
  /**
   * How large it is drawn, in squares, lying as it fits, where that is larger than its shape, as a ski is longer than the
   * strap it goes in: it is taken anywhere over that, and lies with room for all of it.
   */
  readonly drawn?: { readonly wide: number; readonly high: number };
}

export interface Puzzle {
  readonly round: Round;
  readonly seed: number;
  readonly hollow: Shape;
  readonly pieces: readonly FitPiece[];
  /** Whether a finger holds a piece where it took it, as the mouse does, for pieces drawn too large for a finger to hide. */
  readonly isHeldWhereTaken?: boolean;
  /** How far out from the hollow's middle the loose pieces may lie on each side, in squares, where less than the tray: a roof's floor that is clear only so far. */
  readonly tray?: { readonly left: number; readonly right: number };
}

const keyOf = ({ x, y, side }: Quarter) => `${x} ${y} ${side}`;
const BESIDE: readonly At[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** Which quarters each letter of `hollows.ts` fills. */
const FILLS: Readonly<Record<string, readonly number[]>> = { '█': [0, 1, 2, 3], '◢': [0, 1], '◣': [0, 3], '◤': [2, 3], '◥': [1, 2], '·': [] };

export const shapeOf = (rows: readonly string[]): Shape => ({
  wide: [...rows[0]].length, high: rows.length,
  quarters: rows.flatMap((row, down) => [...row].flatMap((letter, x) => FILLS[letter].map((side) => ({ x, y: rows.length - 1 - down, side })))),
});

/** Moved so that its lowest and leftmost squares are 0. */
function settled(quarters: readonly Quarter[]): Shape & { x: number; y: number } {
  const [xs, ys] = [quarters.map(({ x }) => x), quarters.map(({ y }) => y)];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, wide: Math.max(...xs) - x + 1, high: Math.max(...ys) - y + 1, quarters: quarters.map((one) => ({ x: one.x - x, y: one.y - y, side: one.side })) };
}

/** A quarter turn clockwise. */
export const turnedOnce = ({ wide, high, quarters }: Shape): Shape => ({ wide: high, high: wide, quarters: quarters.map(({ x, y, side }) => ({ x: y, y: wide - 1 - x, side: (side + 3) % 4 })) });

const inOrder = ({ quarters }: Shape) => quarters.map(keyOf).sort().join();
/** The same for a piece and all its turns. */
const nameOf = (turned: readonly Shape[]) => turned.map(inOrder).sort()[0];

/**
 * The line round a shape, against the clock, and the lines round its holes, with it: corners only, where the line turns.
 * Undefined if it touches itself at a corner, for metal could not hold together there.
 */
export function outlineOf({ quarters }: Shape): At[][] | undefined {
  const next = new Map<string, { to: At; back: string }>();
  const sides = new Map<string, readonly [At, At]>();
  for (const { x, y, side } of quarters) {
    const corners: readonly At[] = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]];
    const [a, b, middle] = [corners[side], corners[(side + 1) % 4], [x + 0.5, y + 0.5] as const];
    for (const [from, to] of [[a, b], [b, middle], [middle, a]] as const) {
      if (!sides.delete(`${to} ${from}`)) sides.set(`${from} ${to}`, [from, to]);
    }
  }
  for (const [from, to] of sides.values()) {
    if (next.has(String(from))) return undefined;
    next.set(String(from), { to, back: String(from) });
  }
  const loops: At[][] = [];
  while (next.size) {
    const start = next.values().next().value!.back;
    const loop: At[] = [];
    for (let now = start; next.has(now);) {
      const { to } = next.get(now)!;
      next.delete(now);
      loop.push(to);
      now = String(to);
    }
    loops.push(loop.filter(([x, y], i) => {
      const [[px, py], [nx, ny]] = [loop[(i + loop.length - 1) % loop.length], loop[(i + 1) % loop.length]];
      return Math.abs((x - px) * (ny - y) - (y - py) * (nx - x)) > 1e-9;
    }));
  }
  return loops;
}

/** Whether it hangs together by whole sides. */
function isWhole({ quarters }: Shape): boolean {
  const left = new Set(quarters.map(keyOf));
  const reach = [quarters[0]];
  left.delete(keyOf(quarters[0]));
  while (reach.length) {
    const { x, y, side } = reach.pop()!;
    const [dx, dy] = BESIDE[side];
    for (const one of [{ x, y, side: (side + 1) % 4 }, { x, y, side: (side + 3) % 4 }, { x: x + dx, y: y + dy, side: (side + 2) % 4 }]) if (left.delete(keyOf(one))) reach.push(one);
  }
  return left.size === 0;
}

const isSmall = ({ wide, high }: Shape): boolean => wide <= PIECE.longest && high <= PIECE.longest && wide * high <= PIECE.box;

const isPiece = (quarters: readonly Quarter[]): boolean => {
  if (quarters.length < PIECE.least * 4 || quarters.length > PIECE.most * 4) return false;
  const shape = settled(quarters);
  return isSmall(shape) && isWhole(shape) && outlineOf(shape)?.length === 1;
};

/** One try at a cut: which piece each quarter belongs to. */
function tryCut({ quarters }: Shape, { pieces, slants }: FitRound, rng: Rng): Quarter[][] | undefined {
  const owner = new Map<string, number>();
  const parts = new Map<number, Quarter[]>();
  for (const one of quarters) {
    const square = one.y * 100 + one.x;
    owner.set(keyOf(one), square);
    parts.set(square, [...(parts.get(square) ?? []), one]);
  }
  const beyond = ({ x, y, side }: Quarter) => owner.get(keyOf({ x: x + BESIDE[side][0], y: y + BESIDE[side][1], side: (side + 2) % 4 }));
  // Whole squares first: the smallest part joins one beside it, until there are few enough.
  while (parts.size > pieces) {
    const [own, part] = [...parts].map((one) => ({ one, order: one[1].length + rng() * 3 })).sort((a, b) => a.order - b.order)[0].one;
    const beside = [...new Set(part.map(beyond))].filter((other): other is number => other !== undefined && other !== own)
      .filter((other) => { const both = settled([...part, ...parts.get(other)!]); return isSmall(both) && both.quarters.length <= PIECE.most * 4; })
      .map((other) => ({ other, order: parts.get(other)!.length + rng() * 5 })).sort((a, b) => a.order - b.order);
    if (!beside.length) return undefined;
    const { other } = beside[0];
    for (const one of part) owner.set(keyOf(one), other);
    parts.get(other)!.push(...part);
    parts.delete(own);
  }
  // Then half a square here and there goes over to the part beside it.
  for (let i = 0; i < slants * 6; i++) {
    const one = quarters[Math.floor(rng() * quarters.length)];
    const own = owner.get(keyOf(one))!;
    const half = [one, { ...one, side: (one.side + 1) % 4 }];
    const other = beyond(rng() < 0.5 ? half[0] : half[1]);
    if (other === undefined || other === own || ![0, 1, 2, 3].every((side) => owner.get(keyOf({ ...one, side })) === own)) continue;
    const isHalf = (quarter: Quarter) => half.some((each) => keyOf(each) === keyOf(quarter));
    const [less, more] = [parts.get(own)!.filter((quarter) => !isHalf(quarter)), [...parts.get(other)!, ...half]];
    if (!isPiece(less) || !isPiece(more)) continue;
    parts.set(own, less).set(other, more);
    for (const quarter of half) owner.set(keyOf(quarter), other);
  }
  const found = [...parts.values()];
  return found.every(isPiece) ? found : undefined;
}

/** How many pairs are easily taken for each other: as large, and as long and wide. */
export function pairsAlike(pieces: readonly FitPiece[]): number {
  const like = ({ area, turned: [{ wide, high }] }: FitPiece) => `${area} ${Math.min(wide, high)} ${Math.max(wide, high)}`;
  return pieces.reduce((sum, piece, i) => sum + pieces.slice(0, i).filter((other) => like(other) === like(piece)).length, 0);
}

export interface Placed { readonly piece: number; readonly at: Place }

/** Whether a shape, laid with its first square there, is all in the hollow, and on none that is `taken`. */
export const isRoomFor = ({ quarters }: Shape, x: number, y: number, hollow: ReadonlySet<string>, taken?: ReadonlyMap<string, number>): boolean =>
  quarters.every((one) => { const key = `${one.x + x} ${one.y + y} ${one.side}`; return hollow.has(key) && !taken?.has(key); });

/** The quarters that a piece covers there, as keys. */
export const covers = ({ quarters }: Shape, x: number, y: number): string[] => quarters.map((one) => `${one.x + x} ${one.y + y} ${one.side}`);
export const quartersOf = ({ quarters }: Shape): Set<string> => new Set(quarters.map(keyOf));

/** Ways to fill the hollow, up to `most`, with some pieces laid already. Turns that look the same are one. */
export function waysToFill({ hollow, pieces, round }: Puzzle, laid: readonly Placed[] = [], most = 1): Placed[][] {
  const order = hollow.quarters.map(keyOf);
  const number = new Map(order.map((key, i) => [key, i]));
  const isTaken = order.map(() => false);
  for (const { piece, at } of laid) for (const key of covers(pieces[piece].turned[at.turn], at.x, at.y)) isTaken[number.get(key)!] = true;
  const isLaid = pieces.map((_, i) => laid.some(({ piece }) => piece === i));
  /** By the first quarter each covers, for the first one empty has to be covered next. */
  const from: { piece: number; at: Place; own: number[] }[][] = order.map(() => []);
  pieces.forEach(({ turned, turn: only }, piece) => {
    if (isLaid[piece]) return;
    const seen = new Set<string>();
    for (const turn of FIT[round].turns ? [0, 1, 2, 3] : [only]) {
      const shape = turned[turn];
      if (seen.has(inOrder(shape))) continue;
      seen.add(inOrder(shape));
      for (let x = 0; x <= hollow.wide - shape.wide; x++) for (let y = 0; y <= hollow.high - shape.high; y++) {
        const own = covers(shape, x, y).map((key) => number.get(key) ?? -1);
        if (!own.includes(-1)) from[Math.min(...own)].push({ piece, at: { x, y, turn }, own });
      }
    }
  });
  const found: Placed[][] = [];
  const now: Placed[] = [];
  const fill = (start: number) => {
    let next = start;
    while (isTaken[next]) next++;
    if (next === order.length) {
      found.push([...laid, ...now]);
      return;
    }
    for (const { piece, at, own } of from[next]) {
      if (isLaid[piece] || own.some((one) => isTaken[one])) continue;
      isLaid[piece] = true;
      for (const one of own) isTaken[one] = true;
      now.push({ piece, at });
      fill(next + 1);
      now.pop();
      for (const one of own) isTaken[one] = false;
      isLaid[piece] = false;
      if (found.length >= most) return;
    }
  };
  fill(0);
  return found;
}

/** The puzzle for a round and a seed: always the same one, and always with a way to fill it, for it is cut from what it fills. */
export function layPuzzle(round: Round, seed: number): Puzzle {
  const rng = createRng(seed * 101 + round * 7 + 5);
  const own = FIT[round];
  const choices = HOLLOWS[round];
  /** The best so far that is not quite as asked. */
  let spare: Puzzle | undefined;
  for (let tries = 0; ; tries++) {
    const hollow = shapeOf(choices[Math.floor(rng() * choices.length)]);
    const parts = tryCut(hollow, own, rng);
    if (!parts || parts.map(settled).reduce((sum, { wide, high }) => sum + wide * high, 0) > PIECE.boxes) continue;
    const pieces = parts.map((quarters): FitPiece => {
      const { x, y, ...first } = settled(quarters);
      const second = turnedOnce(first);
      const third = turnedOnce(second);
      // Turned, but never so that it looks as if it were not.
      const turned = [first, second, third, turnedOnce(third)] as const;
      // One tap puts it right, or two, never three.
      const others = [2, 3].filter((turn) => inOrder(turned[turn]) !== inOrder(first));
      return { turned: [...turned], area: quarters.length / 4, home: { x, y, turn: 0 }, turn: own.turns && others.length && rng() < 0.8 ? others[Math.floor(rng() * others.length)] : 0 };
    }).map((piece) => ({ piece, order: rng() })).sort((a, b) => a.order - b.order).map(({ piece }) => piece);
    const puzzle: Puzzle = { round, seed, hollow, pieces };
    if (new Set(pieces.map(({ turned }) => nameOf(turned))).size < pieces.length || waysToFill(puzzle, [], MOST_WAYS + 1).length > MOST_WAYS) continue;
    const alike = pairsAlike(pieces);
    if (alike >= own.alike[0] && alike <= own.alike[1]) return puzzle;
    spare ??= puzzle;
    if (tries > 400) return spare;
  }
}
