// What Dog's games are played with, in a castle where no heist is on (#263: "seen by anyone who walks by, in Only walk
// too"): one of its halls stands as for the barge and another as for the topple, with every way open. They are looked for a
// little in each picture, once the castle is walked in.
import type { OpenCastle } from '../castle/createCastle';
import { stand as standBarge, layOn as layBargeOn } from './barge/onPage';
import { anyBargeFloor } from './barge/place';
import type { Round } from './frame';
import { setStanding, type Standing } from './standing';
import { stand as standTopple, layOn as layToppleOn } from './topple/onPage';

const ROUND: Round = 3;
/** So long in each picture, in ms. */
const SHARE = 2;

/** The halls of a castle, as they are with nobody to play in them. */
export function* hallsAtRest({ dressed, level, plan }: Pick<OpenCastle, 'dressed' | 'level' | 'plan'>): Generator<void, readonly Standing[]> {
  const all: Standing[] = [];
  const taken = new Set<string>();
  const barge = yield* anyBargeFloor(dressed, level, ROUND, plan.seed);
  const jars = barge && (yield* layBargeOn(barge, ROUND, plan.seed));
  if (barge && jars) {
    all.push(standBarge({ floor: barge, laid: jars, round: ROUND }, true));
    taken.add(barge.room);
  }
  const topple = yield* anyBargeFloor(dressed, level, ROUND, plan.seed + 1, undefined, taken);
  const things = topple && (yield* layToppleOn(topple, ROUND, plan.seed));
  if (topple && things) all.push(standTopple({ floor: topple, laid: things, round: ROUND }, true));
  return all;
}

export function createHallsAtRest() {
  let castle: OpenCastle | undefined;
  let search: Generator<void, readonly Standing[]> | undefined;
  return {
    /** A castle to stand them in, or none if something else is to be played in it. */
    open(own: OpenCastle | undefined): void {
      [castle, search] = [own, own && hallsAtRest(own)];
      if (own) setStanding(own.dressed, []);
    },
    look(): void {
      if (!castle || !search) return;
      const until = performance.now() + SHARE;
      let now = search.next();
      while (!now.done && performance.now() < until) now = search.next();
      if (!now.done) return;
      search = undefined;
      setStanding(castle.dressed, now.value);
      for (const way of now.value.flatMap((own) => own.shut())) castle.shut.add(way);
    },
  };
}
