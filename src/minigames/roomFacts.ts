// What the minigames have measured of a castle's rooms, kept by room so that each thing is measured once (#267). A heist
// asks every minigame about every room on its ways, for every round, and a room's floor, walls and air are the same each
// time it is asked. So whatever a minigame measures of a room that does not depend on the round or the seed is kept
// here under a name, for the castle and the level it was measured in, and given back as it was. Whoever is given a fact
// does not change it. Plain data.
import type { Storeys } from '../castle/storeys';
import type { Level } from '../player/level';

type Facts = Map<string, unknown>;
const kept = new WeakMap<Storeys, WeakMap<Level, Facts>>();

function factsOf(storeys: Storeys, level: Level): Facts {
  let byLevel = kept.get(storeys);
  if (!byLevel) kept.set(storeys, (byLevel = new WeakMap()));
  let facts = byLevel.get(level);
  if (!facts) byLevel.set(level, (facts = new Map()));
  return facts;
}

/** A fact of a room, by its name: measured the first time it is asked for, in this castle and level, and kept. */
export function factOf<T>(storeys: Storeys, level: Level, room: string, name: string, measure: () => T): T {
  const facts = factsOf(storeys, level);
  const key = `${room}\n${name}`;
  if (facts.has(key)) return facts.get(key) as T;
  const fact = measure();
  facts.set(key, fact);
  return fact;
}

/** The same for one that stops now and then as it is measured, for a page with pictures to draw meanwhile. Once kept, it is given back without stopping. */
export function* measuredFact<T>(storeys: Storeys, level: Level, room: string, name: string, measure: () => Generator<void, T>): Generator<void, T> {
  const facts = factsOf(storeys, level);
  const key = `${room}\n${name}`;
  if (facts.has(key)) return facts.get(key) as T;
  const fact = yield* measure();
  facts.set(key, fact);
  return fact;
}

/** Facts of a room that are measured a piece at a time, as they are asked for: such as the floor at one spot of many. */
export function piecesOf<T>(storeys: Storeys, level: Level, room: string, name: string): Map<string, T> {
  return factOf(storeys, level, room, name, () => new Map<string, T>());
}

/** One piece of those, measured the first time it is asked for. */
export function pieceOf<T>(pieces: Map<string, T>, key: string, measure: () => T): T {
  if (pieces.has(key)) return pieces.get(key) as T;
  const piece = measure();
  pieces.set(key, piece);
  return piece;
}
