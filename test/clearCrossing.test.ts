// A crossing where Dog has a stop: larger than it has to be, with squares off everybody's way and nothing standing on them (docs/CRITICAL_ROUTE.md, *Crossings*).
import { describe, expect, it } from 'vitest';
import { propsOf } from '../src/castle/features';
import type { HeistStop } from '../src/heist/ask';
import { nameRooms } from '../src/heist/places';
import { writeAsk } from '../src/heist/writeAsk';
import { criticalRefusals } from '../src/recipe/criticalRoute';
import { firstCastleInHooks } from './helpers/firstCastle';
import { toldIn, type ToldCastle } from './helpers/heistCastles';

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);

describe('the ask of a crossing where Dog has a stop', () => {
  const asks = SEEDS.map((seed) => writeAsk(seed, { crew: 4, rounds: 3, loot: 'everyRound', crossings: 1 }));
  const dogs = asks.flatMap((ask) => ask.places!.filter(({ by }) => by[0].who === 'dachshund').map((place) => ({ ask, place })));

  it('wants squares off the ways, and a clear floor', () => {
    expect(dogs.length).toBeGreaterThan(150);
    for (const { ask, place } of dogs) {
      expect(place.wants).toEqual({ aside: 6, isClear: true });
      expect(criticalRefusals(ask)).toEqual([]);
    }
  });

  it('is for a study where another stops too, with something for them to cross it for; and there is one study, and one of each thing', () => {
    for (const { ask, place: { by: [, second] } } of dogs) {
      const stops = ask.stops as readonly HeistStop[];
      if (!('at' in second)) continue;
      expect(stops.find(({ id }) => id === second.at)).toMatchObject({ purpose: 'study', thing: 'Telescope' });
      expect(stops.filter((stop) => stop.thing === 'Telescope')).toHaveLength(1);
      const things = stops.flatMap(({ thing }) => (thing ? [thing] : []));
      expect(new Set(things).size).toBe(things.length);
      for (const round of [1, 2, 3]) expect(stops.some((stop) => stop.round === round && stop.thing)).toBe(true);
    }
  });

  it('is refused for a part of a square', () => {
    const { ask, place } = dogs[0];
    expect(criticalRefusals({ ...ask, places: [{ ...place, wants: { aside: 1.5 } }] })).toEqual([`The critical route's place "${place.id}" wants squares off the ways that are no whole number of them.`]);
  });
});

describe.each(['goosemere', 'bearbridge', 'owlscar'])('a clear crossing, in the first castle of %s that has one', (id) => {
  let { dressed, graph, plan } = {} as ToldCastle;
  // Whether its desk and shelves found space at one end is known only once it is furnished.
  // Its machine has a test of its own, and would have some castles planned again without the crossing.
  firstCastleInHooks({ what: 'a clear crossing of fifteen squares', id, wish: { crossings: 1, machine: 'none' }, among: 40, has: (planned) => {
    const given = planned.plan.critical!.places?.find((one) => one.asked.is === 'crossing' && one.asked.wants);
    // One that the second of them stops in: where they only walk through, it is whatever Dog's stop is for.
    if (!given?.given || !('at' in given.asked.by[1]) || given.offers.cells < 15) return undefined;
    return toldIn(planned, ({ places, beats }) => {
      const { clear = [], aside = [], by = [] } = places?.find(({ is }) => is === 'crossing') ?? {};
      // In a few no desk finds a place at all, and there is nothing to take.
      return clear.length >= 11 && aside.length >= 6 && beats[by[1].beat].item !== undefined;
    });
  } }, (found) => { ({ dressed, graph, plan } = found); });
  const place = () => plan.places!.find(({ is }) => is === 'crossing')!;

  it('has fifteen squares or more, eleven of them with nothing on them, and six off every way and joined', () => {
    const { offers, clear, aside } = place();
    expect(offers.cells).toBeGreaterThanOrEqual(15);
    expect(clear!.length).toBeGreaterThanOrEqual(11);
    expect(aside.length).toBeGreaterThanOrEqual(6);
    const { floor } = place();
    const over = new Set([...plan.beats, ...plan.waysOut!].flatMap(({ route }) => route.path.filter((node) => graph.floor[node] === floor).map((node) => graph.cell[node])));
    expect(aside.filter((cell) => over.has(cell))).toEqual([]);
  });

  it('has nothing solid in the middle of a clear square, by where each piece stands', () => {
    const { room, clear } = place();
    const middles = clear!.map((cell) => dressed.storeys.cells.get(cell)!.centre);
    const near = propsOf(dressed).flatMap(({ props }) => props.pieces.filter((piece) => piece.room === room && piece.block && !/leaf/.test(props.models[piece.model].kind))
      .filter(({ at: [x, y] }) => middles.some(([a, b]) => Math.hypot(a - x, b - y) < 0.55)).map((piece) => props.models[piece.model].kind));
    expect(near).toEqual([]);
  });

  it('is still told from any other room, by its desk, with something on it at the far end from the door', () => {
    const { room, by } = place();
    const beat = plan.beats[by[1].beat];
    expect(nameRooms(dressed).get(room)!.landmark).toBe('the desk');
    const asked = dressed.storeys.plan.critical!.stops.map((stop) => stop.asked as HeistStop).find(({ sort }) => sort === 'Telescope')!;
    expect(beat.item?.kind).toBe(asked.thing);
    // It is not where she comes in: she walks on over the room to get to it.
    expect(new Set(beat.route.path.flatMap((node) => (graph.room[node] === room ? [graph.cell[node]] : []))).size).toBeGreaterThanOrEqual(2);
  });
});
