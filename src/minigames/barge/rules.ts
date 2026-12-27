// Dog's barge (docs/BARGE.md), as plain numbers: a polished floor of squares, on which she goes straight on until something
// stops her. Her force, 1 to 4, is what she spends: each jar broken takes one, and with none left she stops where that jar
// was. A crate takes all that is left and flies on with it, breaking jars in its turn. Barrels, bales and stone stop
// anything. The way out bursts for as much force as it has bars. No drawing here.
import { next, WAYS, type Way } from '../push/puzzle';
import { FORCES, type Force } from './measures';

export interface Rink {
  readonly width: number;
  readonly height: number;
  /** For each square, 1 if it is polished floor: what is not is stone, or barrels. */
  readonly open: Uint8Array;
  /** The way out: at the edge of a square, on the way she must be going. */
  readonly door: { readonly square: number; readonly way: Way; readonly bars: Force };
}

/** Squares are numbered row by row, and the jars and the crates are sorted. */
export interface BargeState { readonly dog: number; readonly jars: readonly number[]; readonly crates: readonly number[]; readonly isBurst: boolean }

/** What stopped it: stone, a crate it struck, its last jar, a way out that held, or none, through the way out. */
export type End = 'stone' | 'crate' | 'spent' | 'held' | 'burst';

/** One thing's run in a charge: the dog's, and then that of each crate, one struck by the last. */
export interface Leg {
  readonly what: 'dog' | 'crate';
  readonly from: number;
  readonly to: number;
  /** The squares gone over. */
  readonly length: number;
  /** The jars broken on the way, in order, each with how many squares along it stood. */
  readonly broke: readonly { readonly square: number; readonly at: number }[];
  readonly end: End;
  /** The force left as it stopped. */
  readonly left: number;
}

export interface Charge { readonly way: Way; readonly force: Force; readonly legs: readonly Leg[]; readonly state: BargeState; /** How much came down. */ readonly crash: number }

const sorted = (squares: readonly number[]) => [...squares].sort((a, b) => a - b);

/** What comes of one charge. */
export function charge(rink: Rink, state: BargeState, way: Way, force: Force): Charge {
  const { door, open } = rink;
  const jars = new Set(state.jars);
  const crates = new Set(state.crates);
  const legs: Leg[] = [];
  let dog = state.dog;
  let isBurst = false;
  let left: number = force;
  let [what, from]: ['dog' | 'crate', number] = ['dog', state.dog];
  for (;;) {
    let [at, length] = [from, 0];
    const broke: { square: number; at: number }[] = [];
    let end: End | undefined;
    let struck = -1;
    while (!end) {
      const ahead = next(rink, at, way);
      if (at === door.square && way === door.way) end = left >= door.bars ? 'burst' : 'held';
      else if (ahead < 0 || !open[ahead]) end = 'stone';
      else if (crates.has(ahead)) [end, struck] = ['crate', ahead];
      else {
        [at, length] = [ahead, length + 1];
        if (jars.delete(at)) {
          broke.push({ square: at, at: length });
          if (--left === 0) end = 'spent';
        }
      }
    }
    legs.push({ what, from, to: at, length, broke, end, left });
    if (what === 'dog') dog = at;
    else crates.add(at);
    if (end === 'burst') {
      isBurst = true;
      if (what === 'crate') crates.delete(at);
    }
    if (end !== 'crate') break;
    crates.delete(struck);
    [what, from] = ['crate', struck];
  }
  return { way, force, legs, crash: state.jars.length - jars.size + (isBurst ? 1 : 0), state: { dog, jars: sorted([...jars]), crates: sorted([...crates]), isBurst } };
}

/** Whether a charge changed anything: she moved, or something else did. */
export const isIdle = ({ legs }: Charge): boolean => legs.every(({ length }) => length === 0) && legs.at(-1)!.end !== 'burst';

export interface Move { readonly way: Way; readonly force: Force }

const keyOf = ({ dog, jars, crates }: BargeState) => String.fromCharCode(dog, ...jars, 999, ...crates);

/** The fewest charges to burst the way out, of the forces allowed, or undefined if there are none within `most` charges and `looks` places. */
export function solve(rink: Rink, start: BargeState, most = 14, looks = 40_000, forces: readonly Force[] = FORCES): Move[] | undefined {
  const seen = new Set([keyOf(start)]);
  const queue: { state: BargeState; by?: Move; before: number; depth: number }[] = [{ state: start, before: -1, depth: 0 }];
  for (let k = 0; k < queue.length && queue.length < looks; k++) {
    const { state, depth } = queue[k];
    if (depth >= most) break;
    for (const way of WAYS) {
      for (const force of forces) {
        const done = charge(rink, state, way, force);
        const by = { way, force };
        if (done.state.isBurst) {
          const moves: Move[] = [by];
          for (let at = k; queue[at].by; at = queue[at].before) moves.unshift(queue[at].by!);
          return moves;
        }
        const key = keyOf(done.state);
        if (!seen.has(key)) {
          seen.add(key);
          queue.push({ state: done.state, by, before: k, depth: depth + 1 });
        }
        // Nothing was in the way of a gentle charge, so a harder one is the same.
        if (done.legs.every(({ broke, end }) => broke.length === 0 && end !== 'held')) break;
      }
    }
  }
  return undefined;
}
