// Lays the things on the polished floor: jars, crates and barrels, and a way out, so that it takes as many charges as the
// round asks for, and more than the first thing a thumb would try. Solvable, because it has been solved. It stops now and
// then, for a page with pictures to draw.
import type { Rng } from '../../rng';
import type { Way } from '../push/puzzle';
import { isWalkable } from './hall';
import type { BargeRound } from './measures';
import { charge, solve, type BargeState, type Move, type Rink } from './rules';

export interface Exit { readonly square: number; readonly way: Way }

export interface Laid {
  readonly rink: Rink;
  readonly start: BargeState;
  readonly best: readonly Move[];
  /** The squares that barrels stand on, of the floor's own clear ones. */
  readonly barrels: readonly number[];
}

/** At most so many layings are tried, and of those that will do, the best of so many is kept. */
const TRIES = 260;
const KEPT = 14;
/** On a larger floor there are more things, but no more than so many times as many. */
const MORE = 1.35;
/** Things are scattered so many times over for a way through them. */
const SCATTERS = 30;
/** A search looks no further than this many places while layings are tried. */
const LOOKS = 5000;

export function* layBarge(floor: { open: Uint8Array; width: number; height: number; entry: number; ways?: readonly number[] }, exit: Exit, asked: BargeRound, rng: Rng): Generator<void, Laid | undefined> {
  // On a smaller floor, fewer things: as thickly as the round has them.
  const clear = floor.open.reduce((sum, one) => sum + one, 0);
  const share = Math.min(MORE, clear / (asked.size[0] * asked.size[1] * 0.85));
  const round = { ...asked, jars: Math.max(4, Math.round(asked.jars * share)), barrels: Math.round(asked.barrels * share) };
  const squares = [...floor.open.keys()].filter((square) => floor.open[square] && square !== floor.entry && !floor.ways?.includes(square));
  let best: { laid: Laid; worth: number } | undefined;
  let nearest: { laid: Laid; off: number } | undefined;
  let good = 0;
  const hall = { ...floor, ways: floor.ways ?? [] };
  /** Barrels, crates and jars anywhere, but so that whoever else comes through the hall can still get by. */
  const scatter = (): [barrels: number[], crates: number[], jars: number[]] => {
    for (let k = 0; ; k++) {
      const free = squares.filter((square) => square !== exit.square);
      for (let i = free.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [free[i], free[j]] = [free[j], free[i]];
      }
      const take = (count: number) => free.splice(0, count);
      const all: [number[], number[], number[]] = [take(round.barrels), take(round.crates), take(round.jars)];
      if (k === SCATTERS || isWalkable(hall, new Set(all.flat()))) return all;
    }
  };
  for (let k = 0; k < TRIES && good < KEPT; k++) {
    if (k % 3 === 2) yield;
    const [barrels, crates, jars] = scatter();
    if (!isWalkable(hall, new Set([...barrels, ...crates, ...jars]))) continue;
    const open = floor.open.slice();
    for (const square of barrels) open[square] = 0;
    const rink: Rink = { width: floor.width, height: floor.height, open, door: { ...exit, bars: round.bars } };
    const start: BargeState = { dog: floor.entry, jars: jars.sort((a, b) => a - b), crates: crates.sort((a, b) => a - b), isBurst: false };
    const found = solve(rink, start, round.best[1] + 1, LOOKS);
    if (!found) continue;
    const laid = { rink, start, best: found, barrels };
    const off = Math.max(round.best[0] - found.length, found.length - round.best[1], 0);
    if (off > 0) {
      if (!nearest || off < nearest.off) nearest = { laid, off };
      continue;
    }
    good++;
    // Worth more the more comes down on the best way, the more a crate does of it, and where winding right up each time won't do.
    let [state, before] = [start, start];
    let [crash, most, flown] = [0, 0, 0];
    for (const { way, force } of found) {
      const done = charge(rink, state, way, force);
      [crash, most, flown] = [crash + done.crash, Math.max(most, done.crash), flown + done.legs.length - 1];
      [before, state] = [state, done.state];
    }
    const byForce = solve(rink, start, found.length, LOOKS, [4]);
    // And the more the last one brings down, which is the one she is remembered by.
    const last = charge(rink, before, found.at(-1)!.way, 4).crash;
    const worth = crash + most * 2 + last * 6 + Math.min(flown, 2) * 2 + (byForce ? 0 : 3);
    if (!best || worth > best.worth) best = { laid, worth };
  }
  return best?.laid ?? nearest?.laid;
}
