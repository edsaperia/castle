// What the minigames have measured of a castle's rooms, kept by room so that each thing is measured once (#267). A heist
// asks every minigame about every room on its ways, for every round, and a room's floor, walls and air are the same each
// time it is asked. So whatever a minigame measures of a room that does not depend on the round or the seed is kept
// here under a name, for the castle and the level it was measured in, and given back as it was. Whoever is given a fact
// does not change it. A level can change, as when a door is barred or something stands for a game in a doorway: a fact
// is kept for what the level has shut as it is measured, and is measured again for anything else. Plain data.
import type { Storeys } from '../castle/storeys';
import type { Level } from '../player/level';

type Facts = Map<string, unknown>;
const kept = new WeakMap<Storeys, WeakMap<Level, Map<string, Facts>>>();

/** Each thing that a level can have shut, by a number of its own. */
const numbers = new WeakMap<object, number>();
let counted = 0;
function numberOf(thing: object): number {
  let number = numbers.get(thing);
  if (number === undefined) numbers.set(thing, (number = ++counted));
  return number;
}

/** What the level has now that may change, as a key; or none, if it changes all the time and nothing can be kept. */
function stateOf(level: Level): string | undefined {
  const now = level.changing ? level.changing() : [];
  return now && now.map(numberOf).sort((a, b) => a - b).join(' ');
}

function factsOf(storeys: Storeys, level: Level, state: string): Facts {
  let byLevel = kept.get(storeys);
  if (!byLevel) kept.set(storeys, (byLevel = new WeakMap()));
  let byState = byLevel.get(level);
  if (!byState) byLevel.set(level, (byState = new Map()));
  let facts = byState.get(state);
  if (!facts) byState.set(state, (facts = new Map()));
  return facts;
}

/** A fact of a room, by its name: measured the first time it is asked for, in this castle and level as it is now, and kept. */
export function factOf<T>(storeys: Storeys, level: Level, room: string, name: string, measure: () => T): T {
  const state = stateOf(level);
  if (state === undefined) return measure();
  const facts = factsOf(storeys, level, state);
  const key = `${room}\n${name}`;
  if (facts.has(key)) return facts.get(key) as T;
  const fact = measure();
  facts.set(key, fact);
  return fact;
}

/**
 * The same for one that stops now and then as it is measured, for a page with pictures to draw meanwhile. Once kept, it
 * is given back without stopping. One during which the level changed is not kept.
 */
export function* measuredFact<T>(storeys: Storeys, level: Level, room: string, name: string, measure: () => Generator<void, T>): Generator<void, T> {
  const state = stateOf(level);
  if (state === undefined) return yield* measure();
  const key = `${room}\n${name}`;
  const facts = factsOf(storeys, level, state);
  if (facts.has(key)) return facts.get(key) as T;
  const fact = yield* measure();
  if (stateOf(level) === state) facts.set(key, fact);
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
