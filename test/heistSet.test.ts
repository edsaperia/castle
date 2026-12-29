// A set (src/heist/sets.ts; Ed, on #408: "Six solid gold candlesticks spread throughout the sixth floor"): one prize in
// several pieces over the rooms of a floor or two, in the last round of a larger castle, each on somebody's way. In
// castles of the campaign, made as the page makes them, a step in each hook; and its words, by hand.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, type Planned } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { castleNamed } from '../src/campaign/castles';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { planFromAnswer, startsOf } from '../src/heist/fromAnswer';
import { findOpeningClimb, OPENING_ROUND, startsOver } from '../src/heist/openingClimb';
import { findBatsWayIn, isByRope, startsIn, withWayIn } from '../src/heist/batRope';
import { notHeld } from '../src/heist/leavingInPlay';
import { withLinks } from '../src/heist/links';
import { floorName, clearOf, marksOf, nameRooms, standingPlaces } from '../src/heist/places';
import type { Plan, Start } from '../src/heist/plan';
import { furtherIn, listed, nextRoundThings } from '../src/heist/rounds';
import { isEmptyScene, SET, everySetSaying, setSays, setTakenWords, setWords, withSet } from '../src/heist/sets';
import { SET_KINDS } from '../src/heist/loot';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { flatGround } from './helpers/castleChecks';
import { planInHooks as stepsInHooks } from './helpers/castleInHooks';

const run = <T>(made: Generator<void, T>): T => { let next = made.next(); while (!next.done) next = made.next(); return next.value; };

/** A castle of the campaign and its plan, linked, as the page makes it, a step in each hook. */
function planInHooks(id: string, seed: number, done: (made: { dressed: DressedCastle; graph: NavGraph; linked: Plan; plan: Plan }) => void) {
  let [dressed, level, graph, starts, linked] = [] as unknown as [DressedCastle, Level, NavGraph, Start[], Plan];
  // Planned a step in each hook too, for one with a machine or a high bridge may be planned three times: in one, Foxhall's was over its ten seconds on a slow machine.
  let planned: Planned;
  stepsInHooks(settle(castleNamed(id)!.recipe, seed), seed, true, (own) => { planned = own; });
  beforeAll(() => { dressed = planned.dressed ?? dressCastle(planned.plan); });
  beforeAll(() => { level = createMeshLevel([flatGround(dressed.storeys), ...castleSolids(dressed)]); });
  beforeAll(() => { graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); });
  beforeAll(() => {
    const own = startsOf(dressed, graph);
    const climb = run(findOpeningClimb({ dressed, level }, graph, own.find(({ who }) => who === 'fox'), OPENING_ROUND, dressed.plan.seed));
    starts = climb ? startsOver(own, climb, graph) : own;
  });
  beforeAll(() => {
    const flight = run(findBatsWayIn({ dressed, level }, graph, starts, dressed.plan.seed));
    const told = withWayIn(planFromAnswer(dressed, graph, level, startsIn(starts, flight, graph), flight ? 'bat' : undefined, isByRope(flight))!.plan, flight);
    linked = withLinks(told, { graph, storeys: dressed.storeys, names: nameRooms(dressed), marks: marksOf(dressed, told.signs) }, dressed.doors, clearOf(dressed));
  });
  beforeAll(() => { done({ dressed, graph, linked, plan: withSet(linked, dressed, graph) }); });
}

// Goosemere (22) and Foxhall (28), whose last rounds are their third.
describe.each([['goosemere', 9, 'Scent bottle'], ['foxhall', 9, 'Gold candlestick'], ['bearbridge', 5, 'Amber necklace']] as const)('the set in %s, seed %i', (id, seed, kind) => {
  let made: Parameters<Parameters<typeof planInHooks>[2]>[0];
  planInHooks(id, seed, (own) => { made = own; });

  it('is three to six of the castle’s own kind in the last round, a piece in each of as many rooms', () => {
    const { set, beats } = made.plan;
    expect(set).toBeDefined();
    expect(set!.kind).toBe(kind);
    expect(set!.round).toBe(Math.max(...beats.map(({ round }) => round ?? 1)));
    expect(set!.pieces.length).toBeGreaterThanOrEqual(SET.least);
    expect(set!.pieces.length).toBeLessThanOrEqual(SET.most);
    expect(new Set(set!.pieces.map(({ room }) => room)).size).toBe(set!.pieces.length);
  });

  it('has a piece in the room of each scene with nothing in it on its floors, first, and the rest on the last round’s ways, over one floor or two beside it, and nowhere else is changed', () => {
    const { set, beats } = made.plan;
    const empty = new Set(beats.filter(isEmptyScene).map(({ where }) => where.room));
    const passed = new Set(beats.filter(({ round }) => round === set!.round).flatMap(({ route }) => route.path.map((id) => made.graph.room[id])));
    for (const { room } of set!.pieces) expect(empty.has(room) || passed.has(room), room).toBe(true);
    // Every empty scene on its floors with somewhere for a piece has one, while there are pieces to spare.
    const rooms = set!.pieces.map(({ room }) => room);
    const on = new Set(set!.pieces.map(({ floor }) => floor));
    const places = standingPlaces(made.dressed);
    const unfilled = [...empty].filter((room) => on.has(made.dressed.storeys.plan.rooms.find(({ id }) => id === room)!.floor) && places.get(room)?.length && !rooms.includes(room));
    if (rooms.length < SET.most) expect(unfilled).toEqual([]);
    const floors = [...new Set(set!.pieces.map(({ floor }) => floor))];
    expect(floors.length).toBeLessThanOrEqual(2);
    if (floors.length === 2) expect(Math.abs(floors[0] - floors[1])).toBe(1);
    for (const { room, floor } of set!.pieces) expect(made.dressed.storeys.plan.rooms.find(({ id }) => id === room)!.floor).toBe(floor);
    expect({ ...made.plan, set: undefined }).toEqual({ ...made.linked, set: undefined });
  });

  it('stands each piece on a bare place on furniture, clear of what a beat takes', () => {
    const places = standingPlaces(made.dressed);
    const taken = made.plan.beats.flatMap(({ item }) => (item ? [item.at] : []));
    for (const { at, room } of made.plan.set!.pieces) {
      expect(places.get(room)).toContainEqual(expect.objectContaining({ at }));
      for (const one of taken) expect(Math.hypot(one.x - at.x, one.z - at.z)).toBeGreaterThan(SET.apart);
    }
  });

  it('is counted among what is still to be had before its round, and in that round', () => {
    const { set, beats } = made.plan;
    const before = beats.findIndex(({ round }) => round === set!.round) - 1;
    expect(before).toBeGreaterThanOrEqual(0);
    const pieces = set!.pieces.map(() => kind);
    expect(furtherIn(made.plan, before).filter((one) => one === kind)).toEqual(pieces);
    expect(nextRoundThings(made.plan, before).filter((one) => one === kind)).toEqual(pieces);
  });
});

describe('no set in Houndsmoor, which is smaller', () => {
  let made: Parameters<Parameters<typeof planInHooks>[2]>[0];
  planInHooks('houndsmoor', 9, (own) => { made = own; });
  it('has none', () => {
    expect(made.dressed.storeys.plan.recipe.size).toBeLessThan(SET.fromSize);
    expect(made.plan.set).toBeUndefined();
  });
});

describe('the words of a set', () => {
  const piece = (floor: number) => ({ at: { x: 0, y: 0, z: 0 }, turn: 0, room: 'r', floor });
  // Floor 1 is the ground floor: Ed's sixth floor is floor 7.
  it('count it and say where it is, for the briefing', () => {
    expect(setWords({ kind: 'Gold candlestick', pieces: [7, 7, 7, 7, 7, 7].map(piece) }, floorName)).toBe('Six gold candlesticks, all over the sixth floor.');
    expect(setWords({ kind: 'Gold candlestick', pieces: [3, 4, 4].map(piece) }, floorName)).toBe('Three gold candlesticks, all over the third floor and the second floor.');
  });
  it('say how many of how many are had as each is taken', () => {
    const set = { kind: 'Gold candlestick' as const, pieces: [7, 7, 7, 7, 7, 7].map(piece) };
    expect([1, 2, 5, 6].map((taken) => setTakenWords(taken, set))).toEqual(['One of six gold candlesticks', 'Two of six gold candlesticks', 'Five of six gold candlesticks', 'All six gold candlesticks']);
  });
  it('say once what a whole one is for, by what it is and how many there are', () => {
    expect(setSays({ kind: 'Gold candlestick', pieces: [7, 7, 7].map(piece) })).toBe('One is a gold candlestick. All three is a fortune. Eyes open.');
    expect(setSays({ kind: 'Amber necklace', pieces: [7, 7, 7, 7, 7, 7].map(piece) })).toBe('One is an amber necklace. All six is a fortune. Eyes open.');
    // For whoever records them: each kind of set there is, of three to six.
    expect(new Set(everySetSaying(SET_KINDS)).size).toBe(4 * SET_KINDS.length);
  });
  it('count several of a kind in a list, and take what is held off what is left a piece for a piece', () => {
    expect(listed(['Jewelled book', 'Gold candlestick', 'Gold candlestick', 'Gold candlestick'])).toBe('the jewelled book and three gold candlesticks');
    expect(listed(['Gold candlestick'])).toBe('the gold candlestick');
    expect(notHeld(['Gold candlestick', 'Gold candlestick', 'Gold candlestick', 'Crown'], ['Gold candlestick'])).toEqual(['Gold candlestick', 'Gold candlestick', 'Crown']);
  });
});
