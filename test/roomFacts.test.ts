// A room's facts, measured once (#267): what is kept gives the very places that measuring afresh gives, and is used.
import { describe, expect, it } from 'vitest';
import type { Storeys } from '../src/castle/storeys';
import { withShutWays, type ShutWay } from '../src/castle/shutWays';
import { HEIST_GAMES } from '../src/heist/games/list';
import { bargeOnTheWay, stand } from '../src/minigames/barge/onPage';
import { factOf, measuredFact, pieceOf, piecesOf } from '../src/minigames/roomFacts';
import type { Level } from '../src/player/level';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

const storeys = {} as Storeys;
const level = (): Level => ({ surfaceBelow: () => 0, nearest: () => undefined });

describe('the store', () => {
  it('measures a fact the first time it is asked for, and gives back the same after', () => {
    const [one, other] = [level(), level()];
    let measured = 0;
    const measure = () => ({ times: ++measured });
    const first = factOf(storeys, one, 'r1', 'floor', measure);
    expect(factOf(storeys, one, 'r1', 'floor', measure)).toBe(first);
    expect(measured).toBe(1);
    // Another name, another room, another level or another castle is another fact.
    factOf(storeys, one, 'r1', 'walls', measure);
    factOf(storeys, one, 'r2', 'floor', measure);
    factOf(storeys, other, 'r1', 'floor', measure);
    factOf({} as Storeys, one, 'r1', 'floor', measure);
    expect(measured).toBe(5);
  });

  it('keeps nothing of a measuring that is not finished', () => {
    const one = level();
    expect(() => factOf(storeys, one, 'r', 'f', () => { throw new Error('no'); })).toThrow();
    expect(factOf(storeys, one, 'r', 'f', () => 7)).toBe(7);
  });

  it('stops while it measures, and not once it is kept', () => {
    const one = level();
    function* measure(): Generator<void, number> { yield; yield; return 3; }
    const run = (): [number, number] => {
      const going = measuredFact(storeys, one, 'r', 'air', measure);
      let [stops, step] = [0, going.next()];
      while (!step.done) { stops++; step = going.next(); }
      return [stops, step.value];
    };
    expect(run()).toEqual([2, 3]);
    expect(run()).toEqual([0, 3]);
  });

  it('keeps a fact for what the level has shut as it is measured, and measures again for anything else', () => {
    const shut: object[] = [];
    const one: Level = { ...level(), changing: () => shut };
    let measured = 0;
    const measure = () => ++measured;
    expect(factOf(storeys, one, 'r', 'f', measure)).toBe(1);
    const door = {};
    shut.push(door);
    expect(factOf(storeys, one, 'r', 'f', measure)).toBe(2);
    expect(factOf(storeys, one, 'r', 'f', measure)).toBe(2);
    // Open again, it is as it was, and what was measured then holds.
    shut.pop();
    expect(factOf(storeys, one, 'r', 'f', measure)).toBe(1);
    // The same things shut, in any order, are the same.
    const [a, b] = [{}, {}];
    shut.push(a, b);
    expect(factOf(storeys, one, 'r', 'f', measure)).toBe(3);
    shut.reverse();
    expect(factOf(storeys, one, 'r', 'f', measure)).toBe(3);
  });

  it('keeps nothing of a level that changes all the time, nor what was measured while it changed', () => {
    let measured = 0;
    const moving: Level = { ...level(), changing: () => undefined };
    factOf(storeys, moving, 'r', 'f', () => ++measured);
    factOf(storeys, moving, 'r', 'f', () => ++measured);
    expect(measured).toBe(2);
    const shut: object[] = [];
    const one: Level = { ...level(), changing: () => shut };
    function* measure(): Generator<void, number> { yield; shut.push({}); return ++measured; }
    const run = () => { const going = measuredFact(storeys, one, 'r', 'air', measure); let step = going.next(); while (!step.done) step = going.next(); return step.value; };
    expect(run()).toBe(3);
    shut.length = 0;
    expect(run()).toBe(4);
  });

  it('keeps pieces of a fact, each the first time it is asked for', () => {
    const one = level();
    let measured = 0;
    const pieces = piecesOf<number | undefined>(storeys, one, 'r', 'floor at a spot');
    expect(piecesOf(storeys, one, 'r', 'floor at a spot')).toBe(pieces);
    expect(pieceOf(pieces, 'a', () => (measured++, undefined))).toBeUndefined();
    expect(pieceOf(pieces, 'a', () => (measured++, 1))).toBeUndefined();
    expect(pieceOf(pieces, 'b', () => (measured++, 2))).toBe(2);
    expect(measured).toBe(2);
  });
});

/** The games that keep what they measure of a room. */
const KEEPING = ['shot', 'trap', 'swoop', 'barge', 'topple', 'tug', 'box', 'brew', 'cogs'];

/** Counts what the level is asked: a new one of these keeps nothing that another has measured. */
function counted(of: Level): { level: Level; asked: () => number } {
  let asked = 0;
  return {
    level: {
      pieces: of.pieces,
      surfaceBelow: (...at) => (asked++, of.surfaceBelow(...at)),
      nearest: (...at) => (asked++, of.nearest(...at)),
      ...(of.cast && { cast: (...at: Parameters<NonNullable<Level['cast']>>) => (asked++, of.cast!(...at)) }),
    },
    asked: () => asked,
  };
}

describe('in a heist castle', () => {
  let castle: HeistCastle;
  heistInHooks(100, (built) => { castle = built; });

  for (const name of KEEPING) {
    it(`${name}: what is kept gives the same places as measuring afresh, and saves asking the stone`, () => {
      const game = HEIST_GAMES.find((one) => one.name === name)!;
      const { dressed, graph, plan } = castle;
      const asked = plan.beats.flatMap((beat) => [...new Set([...beat.route.through, beat.where.room])].map((room) => ({ beat, room })));
      const placed = (level: Level, round: 1 | 3 | 5) => asked.map(({ beat, room }) => {
        const going = game.place({ dressed, level, graph }, { room, round, seed: 7 + round, beat });
        let step = going.next();
        while (!step.done) step = going.next();
        return step.value;
      });
      // One level kept for the whole heist, asked for the other rounds first, as a heist asks.
      const keeping = counted(castle.level);
      placed(keeping.level, 1);
      placed(keeping.level, 5);
      const before = keeping.asked();
      const kept = placed(keeping.level, 3);
      const fresh = counted(castle.level);
      const afresh = placed(fresh.level, 3);
      // As data: a hall's air carries its own ways of asking it, which are new functions each time it is measured.
      const asData = (places: unknown[]) => places.map((one) => JSON.stringify(one, (_key, value) => (value instanceof Uint8Array ? [...value].join('') : value)));
      expect(asData(kept)).toEqual(asData(afresh));
      // At least one of them is placed, or the sameness says little.
      expect(afresh.some(Boolean)).toBe(true);
      expect(keeping.asked() - before).toBeLessThan(fresh.asked());
    });
  }
});

describe('with something standing for a game', () => {
  let castle: HeistCastle;
  heistInHooks(100, (built) => { castle = built; });

  it('a hall\'s tiles are measured again once its barricade stands in the way out, and are as they were once it is open', () => {
    const { dressed, plan } = castle;
    const shut = new Set<ShutWay>();
    // The level of the castle's page, in which what is shut changes as the heist goes on.
    const live = withShutWays(castle.level, shut);
    const asked = plan.beats.flatMap((beat) => {
      const way = [...beat.route.through, beat.where.room];
      return way.slice(1, -1).map((room, i) => ({ room, way: { from: way[i], to: way[i + 2] } }));
    });
    const lay = (level: Level, room: string, way: { from: string; to: string }) => {
      const going = bargeOnTheWay(dressed, level, 1, 7, room, way);
      let step = going.next();
      while (!step.done) step = going.next();
      return step.value;
    };
    const found = asked.map(({ room, way }) => ({ room, way, laid: lay(live, room, way) })).find(({ laid }) => laid);
    expect(found).toBeDefined();
    const { room, way, laid } = found!;
    // Its barricade, and what stands on its tiles, as the heist has them from when the plan is made.
    for (const one of stand(laid!).shut()) shut.add(one);
    expect(shut.size).toBeGreaterThan(0);
    const asData = (one: unknown) => JSON.stringify(one, (_key, value) => (value instanceof Uint8Array ? [...value].join('') : value));
    const afresh = lay(withShutWays({ ...castle.level }, new Set(shut)), room, way);
    expect(asData(lay(live, room, way))).toBe(asData(afresh));
    // With the barricade in the doorway, that doorway is no way out to barricade: it is not the same as before.
    expect(asData(afresh)).not.toBe(asData(laid));
    shut.clear();
    expect(asData(lay(live, room, way))).toBe(asData(laid));
  });
});
