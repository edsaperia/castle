// Lays Dog's topple out backwards: the last thing first, which falls on the barricade, then what falls on that, and so on to
// the one she rams; then some of them are turned the wrong way, and others stood about. So it can always be done. It stops
// now and then, for a page with pictures to draw.
import type { Rng } from '../../rng';
import { backOf, next, WAYS, type Way } from '../push/puzzle';
import { isWalkable } from '../barge/hall';
import { PIECES, type PieceKind, type ToppleRound } from './measures';
import { beyond, cascade, solve, walkable, type Hall, type Piece, type Plan } from './rules';

export interface LaidTopple { readonly hall: Hall; readonly pieces: readonly Piece[]; readonly entry: number; readonly best: Plan; readonly barrels: readonly number[] }

const TRIES = 400;
const KEPT = 12;
const KINDS = Object.keys(PIECES) as PieceKind[];
const shuffled = <One>(all: readonly One[], rng: Rng): One[] => all.map((one) => ({ one, by: rng() })).sort((a, b) => a.by - b.by).map(({ one }) => one);

export function* layTopple(floor: { open: Uint8Array; width: number; height: number; entry: number; ways?: readonly number[] }, exit: { square: number; way: Way }, asked: ToppleRound, rng: Rng): Generator<void, LaidTopple | undefined> {
  let best: { laid: LaidTopple; worth: number } | undefined;
  let good = 0;
  for (let k = 0; k < TRIES && good < KEPT; k++) {
    if (k % 6 === 5) yield;
    // A floor with less room has a shorter run.
    const weight = k < TRIES / 2 ? asked.weight : Math.max(3, asked.weight - 1 - Math.floor((k - TRIES / 2) / 80));
    const run = runTo(floor, exit, weight, rng);
    if (!run) continue;
    const { pieces, kept } = run;
    const free = shuffled([...floor.open.keys()].filter((square) => floor.open[square] && !kept.has(square) && square !== floor.entry), rng);
    const barrels = free.splice(0, asked.barrels);
    const others = free.splice(0, asked.others).map((square): Piece => ({ square, kind: KINDS[Math.floor(rng() * 2)], way: Math.floor(rng() * 4) as Way, isDown: false }));
    if (!isWalkable({ ...floor, ways: floor.ways ?? [] }, new Set([...barrels, ...others.map(({ square }) => square), ...pieces.map(({ square }) => square)]))) continue;
    const open = floor.open.slice();
    for (const square of barrels) open[square] = 0;
    const hall: Hall = { width: floor.width, height: floor.height, open, door: { ...exit, weight } };
    const wrong = new Set(shuffled([...pieces.keys()], rng).slice(0, Math.min(asked.wrong, weight)));
    const all = [...pieces.map((piece, i) => (wrong.has(i) ? { ...piece, way: ((piece.way + (rng() < 0.7 ? 3 : 2)) % 4) as Way } : piece)), ...others];
    // She must be able to stand beside every one of the run.
    const reach = walkable(hall, all, floor.entry);
    if (!pieces.every(({ square }) => WAYS.some((way) => { const beside = next(hall, square, way); return beside >= 0 && reach[beside]; }))) { yield; continue; }
    const found = solve(hall, all, floor.entry, 8000);
    if (!found || found.turns < Math.min(asked.wrong, 3) || found.turns > asked.wrong * 2) { yield; continue; }
    good++;
    // Worth more the more corners the run turns, the taller things there are in it, and the less comes down as it stands.
    const corners = found.run.filter(({ way }, i) => i > 0 && way !== found.run[i - 1].way).length;
    const most = Math.max(...all.flatMap((_, i) => WAYS.map((way) => cascade(hall, all, i, way).falls.length)));
    const worth = corners * 2 + new Set(found.run.map(({ piece }) => all[piece].kind)).size * 2 + Math.min(found.turns, asked.wrong * 2) - most + weight * 3;
    if (!best || worth > best.worth) best = { worth, laid: { hall, pieces: shuffled(all, rng), entry: floor.entry, best: found, barrels } };
    yield;
  }
  if (!best) return undefined;
  // Shuffled, the pieces have other numbers.
  const { laid } = best;
  return { ...laid, best: solve(laid.hall, laid.pieces, laid.entry)! };
}

/** A run of so many, the first to fall last found, with the squares it needs kept clear; undefined if it could not be got in. */
function runTo(floor: { open: Uint8Array; width: number; height: number; entry: number }, exit: { square: number; way: Way }, weight: number, rng: Rng): { pieces: Piece[]; kept: Set<number> } | undefined {
  const pieces: Piece[] = [];
  const kept = new Set<number>([floor.entry]);
  const isFree = (square: number) => square >= 0 && floor.open[square] === 1 && !kept.has(square);
  /** One so far back from a square along the way it falls, with clear floor between. */
  const putBack = (from: number, way: Way, back: number, kind: PieceKind): boolean => {
    const squares = Array.from({ length: back }, (_, i) => beyond(floor, from, backOf(way), i + 1));
    const square = back === 0 ? from : squares.at(-1)!;
    if (back === 0 ? !isFree(from) : !squares.every(isFree)) return false;
    for (const one of squares) kept.add(one);
    kept.add(square);
    pieces.push({ square, kind, way, isDown: false });
    return true;
  };
  const kindFor = (reach: number) => { const can = KINDS.filter((kind) => PIECES[kind].reach >= reach && PIECES[kind].reach <= reach + 1); return can[Math.floor(rng() * can.length)]; };
  // The last of them stands within reach of the barricade, which is one square beyond the last.
  const last = 1 + Math.floor(rng() * 2);
  if (last === 1 ? !putBack(exit.square, exit.way, 0, kindFor(1)) : !isFree(exit.square) || !putBack(exit.square, exit.way, 1, kindFor(2))) return undefined;
  kept.add(exit.square);
  while (pieces.length < weight) {
    const onto = pieces.at(-1)!;
    const ways = shuffled(WAYS.filter((way) => way !== backOf(onto.way)), rng);
    const isIn = ways.some((way) => shuffled([1, 2, 3], rng).some((back) => putBack(onto.square, way, back, kindFor(back))));
    if (!isIn) return undefined;
  }
  return { pieces: pieces.reverse(), kept };
}
