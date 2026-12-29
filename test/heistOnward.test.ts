// Going on after an offer, and after a wrong turn: from where they stand, past where a minigame still to come begins, and
// never by a way that has just been walked. And how the offer is answered.
import { describe, expect, it } from 'vitest';
import { beginsWhereNew, onwardFrom, begunFrom, isGathered, shortOf, standsBeside } from '../src/heist/goingOn';
import { guideOn, wayFrom } from '../src/heist/guide';
import { HEIST } from '../src/heist/measures';
import { answeringOf } from '../src/heist/offering';
import type { Beat, Plan } from '../src/heist/plan';
import { createPlanClock, timelineOf } from '../src/heist/scenes/timeline';
import { ANOTHER_WAY, doneWords } from '../src/heist/scenes/words';
import { clearJoins, pathLength, type NavGraph } from '../src/guards/navigation';
import { metres } from '../src/scale';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

/** Two ways from 0 to 4, all steps of 1 but those by 5 and 6: straight on by 1, 2 and 3; or round by 5 and 6, into the hall by its other door. */
const graph = {
  x: [0, 1, 2, 3, 4, 1, 3], y: [0, 0, 0, 0, 0, 2, 2], height: [0, 0, 0, 0, 0, 0, 0], floor: [1, 1, 1, 1, 1, 1, 1],
  kind: Array(7).fill('cell'), cell: ['a', 'b', 'c', 'd', 'e', 'f', 'g'], room: ['cellar', 'cellar', 'passage', 'hall', 'hall', 'kitchen', 'kitchen'],
  next: [[1, 5], [0, 2], [1, 3], [2, 4, 6], [3], [0, 6], [5, 3]],
} as unknown as NavGraph;
const route = { path: [0, 5, 6, 3, 4], length: 9, through: ['kitchen'] };
const guarded = { who: 'mouse', kind: 'walk', round: 2, route, target: 60, game: { name: 'evade', room: 'hall', watch: { start: { x: 3, y: 0, z: -2 } } } } as unknown as Beat;

describe('going on from where they stand', () => {
  it('goes by the doorway at which the guards’ scene begins, while it is still to come, and else straight on', () => {
    expect(onwardFrom(graph, guarded, 0, true)!.path).toEqual([0, 5, 6, 3, 4]);
    expect(onwardFrom(graph, guarded, 0, false)!.path).toEqual([0, 1, 2, 3, 4]);
    expect(onwardFrom(graph, { route }, 0, true)!.path).toEqual([0, 1, 2, 3, 4]);
    expect(onwardFrom(graph, guarded, 0, true)!.through).toEqual(['kitchen']);
  });

  it('sends nobody back a long way for it', () => {
    const far = { ...graph, x: graph.x.map((x, i) => (i === 5 ? -40 : x)) } as NavGraph;
    expect(onwardFrom(far, guarded, 0, true)!.path).toEqual([0, 1, 2, 3, 4]);
  });

  it('goes by a key that is to be brought to its end first, however far round that is', () => {
    const [far, fetched] = [{ ...graph, x: graph.x.map((x, i) => (i === 5 ? -40 : x)) } as NavGraph, { route }];
    expect(onwardFrom(far, fetched, 1, false)!.path).toEqual([1, 2, 3, 4]);
    // By the second place of its own way, in the kitchen.
    expect(onwardFrom(far, fetched, 1, false, 1)!.path).toEqual([1, 0, 5, 6, 3, 4]);
  });

  it('makes a beat’s time shorter by the walk that is spared', () => {
    const begun = begunFrom(graph, guarded, 6);
    expect(begun.route.path).toEqual([6, 3, 4]);
    // The walk is 1 + 2 by the one and by way of two steps of √5 and 2 more by the other.
    const spared = Math.hypot(1, 2) + 2;
    expect(route.length - begun.route.length).toBeCloseTo(spared);
    expect(guarded.target - begun.target).toBeCloseTo(spared / HEIST.pace);
    expect(begunFrom(graph, guarded, 0)).toBe(guarded);
  });

  it('is for the first beat of a round after another, unless they come in by a way of their own or are leaving', () => {
    const plan = (...beats: object[]) => ({ beats }) as unknown as Plan;
    expect([0, 1, 2].map((i) => isGathered(plan({ round: 1 }, { round: 2 }, { round: 2 }), i))).toEqual([false, true, false]);
    expect(isGathered(plan({ round: 1 }, { round: 2, comesIn: {} }), 1)).toBe(false);
    expect(isGathered(plan({ round: 1 }, { round: 2, kind: 'out' }), 1)).toBe(false);
  });

  it('opens a heist at a minigame a little short of its room, and before a stair rather than under it', () => {
    expect(shortOf(graph, [0, 1, 2, 3, 4], 3)).toBe(1);
    expect(shortOf(graph, [0, 1, 2, 3, 4], 1)).toBe(0);
    // The second and the third are steps of a stair.
    const stair = { height: [0, NaN, NaN, 2, 2] };
    expect(shortOf(stair, [0, 1, 2, 3, 4], 4)).toBe(0);
    expect(shortOf(stair, [4, 0, 1, 2, 3], 4)).toBe(1);
  });

  it('stands them a step on from whoever was there, in the same room', () => {
    expect(standsBeside(graph, { path: [0, 1, 2, 3], length: 3, through: [] }, { x: 0, z: 0 })).toBe(1);
    // Nowhere else in the room: where the way begins.
    expect(standsBeside(graph, { path: [2, 3], length: 1, through: [] }, { x: 2, z: 0 })).toBe(2);
  });
});

describe('fallen to where nothing leads on', () => {
  // A court with one way out, by a store, up to the hall; and a bridge over it, that they fell from.
  const below = {
    x: [0, 0, 1, 2, 3], y: [0, 0, 0, 0, 0], height: [2, 0, 0, 0, 0], floor: [2, 1, 1, 1, 1], kind: Array(5).fill('cell'), cell: ['a', 'b', 'c', 'd', 'e'],
    room: ['bridge', 'court', 'court', 'store', 'hall'], next: [[4], [2], [1, 3], [2, 4], [3, 0]],
  } as unknown as NavGraph;
  /** With a table on the line from the store to the hall, which is walked round. */
  const solid = (from: number, to: number) => ({ nearest: (x: number) => (x > from && x < to ? {} : undefined) });

  it('is led out by a way that something stands on, since one walks round it, and not back to where they fell from', () => {
    const cleared = { ...below, next: below.next.map((own) => [...own]) } as NavGraph;
    while (!clearJoins(cleared, solid(2.3, 2.7))(1000));
    expect(cleared.next[3]).toEqual([2]);
    const names = new Map(['bridge', 'court', 'store', 'hall'].map((room) => [room, { name: room, kind: 'chamber' }]));
    const guide = { graph: cleared, storeys: { plan: { passages: [] }, cells: new Map(), rooms: [] }, names } as unknown as Parameters<typeof guideOn>[0];
    const spot = { room: 'court', floor: 1, x: 0, y: 0, yaw: 0 };
    const way = { path: [0, 4], length: 3, through: [] };
    const led = (own: typeof guide) => wayFrom(own, spot, way.path.at(-1)!)?.map(({ room }) => room);
    expect(led(guide)).toEqual(['court', 'store', 'hall']);
    // Whatever nobody could walk round is no way still: the graph itself is as it was.
    expect(cleared.next[3]).toEqual([2]);
    expect(led({ ...guide, graph: { ...cleared, stoodOn: undefined } })).toBeUndefined();
    // And where a way leads on without, it is that one.
    expect(led({ ...guide, graph: below })).toEqual(['court', 'store', 'hall']);
  });
});

describe('a way that somebody else has walked', () => {
  /** A corridor of 20 places, 2 m apart, the 13th of them on a stair. */
  const line = (kind = (_: number) => 'cell') => ({ x: Array.from({ length: 20 }, (_, i) => i), y: Array(20).fill(0), height: Array(20).fill(0).map((_, i) => (kind(i) === 'stair' ? NaN : 0)), floor: Array(20).fill(1), kind: Array.from({ length: 20 }, (_, i) => (kind(i) === 'stair' ? 'cell' : kind(i))), room: Array(20).fill('corridor') }) as unknown as NavGraph;
  const path = Array.from({ length: 20 }, (_, i) => i);
  const upTo = (last: number) => new Set(path.slice(0, last + 1));
  it('is begun 8 m before it comes to anywhere new', () => {
    expect(beginsWhereNew(line(), path, upTo(14))).toBe(10);
  });
  it('is never begun on a stair or in a doorway, but before it', () => {
    expect(beginsWhereNew(line((i) => (i === 10 ? 'stair' : 'cell')), path, upTo(14))).toBe(9);
    expect(beginsWhereNew(line((i) => (i === 10 ? 'way' : i === 9 ? 'stair' : 'cell')), path, upTo(14))).toBe(8);
  });
  it('is begun 12 m from its end where all of it has been walked', () => {
    expect(beginsWhereNew(line(), path, upTo(19))).toBe(13);
  });
  it('is walked whole where little would be spared, or nothing', () => {
    expect(beginsWhereNew(line(), path, upTo(10))).toBeUndefined();
    expect(beginsWhereNew(line(), path, new Set())).toBeUndefined();
  });
});

describe('the offer', () => {
  it('is answered by a press, unless the address or the cog says by walking', () => {
    expect([answeringOf('', undefined), answeringOf('', 'walk'), answeringOf('?offer=press', 'walk'), answeringOf('?offer=walk', null), answeringOf('?offer=nonsense', 'nonsense')]).toEqual(['press', 'walk', 'press', 'walk', 'press']);
  });

  it('goes straight on from an answer: no way is inked again, and only the next scene is told', () => {
    const { pieces } = timelineOf({ hasThing: false, isLate: false, isSeen: true, isAnswered: true });
    expect(pieces.map(({ part }) => part)).toEqual(['plan', 'down', 'above', 'opening']);
    const clock = createPlanClock({ told: 0, rubs: 0, isOffer: false, isAnswered: true, isBend: false, isEnd: false, pace: 1 });
    expect(clock.begins).toBe(0);
    expect(clock.drawn(0)).toMatchObject({ tick: 1, gives: 1, rubs: 1 });
  });
});

it('says of a scene that was missed only that it was another way', () => {
  const plan = { beats: [{ who: 'fox', round: 1, where: { room: 'hall', floor: 1 } }] } as unknown as Plan;
  expect(doneWords(plan, 0, new Map(), true)).toBe(ANOTHER_WAY);
  expect(doneWords(plan, 0, new Map(), true)).not.toMatch(/planned/);
  expect(doneWords(plan, 0, new Map())).toBe('As planned.');
});

describe.each([12, 31])('castle %i', (seed) => {
  let castle: HeistCastle;
  heistInHooks(seed, (one) => { castle = one; });

  it('begins each round where the last one ended, or further on, and has nobody walk far again what another has walked', () => {
    const { beats } = castle.plan;
    const walked = new Set<number>();
    let [scenes, further] = [0, 0];
    beats.forEach(({ route: { path }, round, who }, i) => {
      const before = beats[i - 1];
      if (before && round! > 1 && before.who !== who) {
        scenes++;
        const isWhereItEnded = path[0] === before.route.path.at(-1);
        if (before.round !== round) expect(isWhereItEnded || walked.has(path[0]), `beat ${i + 1}`).toBe(true);
        // 14 m is not worth sparing, and it may be some steps back to a floor to stand on: 30 m at the most.
        const isNew = path.findIndex((id) => !walked.has(id));
        expect(pathLength(castle.graph, path.slice(0, isNew < 0 ? path.length : isNew)), `beat ${i + 1}`).toBeLessThan(metres(30));
        if (!isWhereItEnded) further++;
      }
      for (const id of path) walked.add(id);
    });
    expect(scenes).toBeGreaterThan(1);
    expect(further).toBeGreaterThan(0);
  });

  it('gives the directions from the room they stand in, and not from the beginning, once a minigame is over', () => {
    const { graph: own, dressed, names, plan } = castle;
    const { route: way } = plan.beats.find((beat) => new Set(beat.route.through).size >= 2)!;
    const at = way.path.findIndex((id) => own.room[id] === way.through[1]);
    const spot = { room: own.room[way.path[at]], floor: own.floor[way.path[at]], x: own.x[way.path[at]], y: own.y[way.path[at]], yaw: 0 };
    const { state } = guideOn({ graph: own, storeys: dressed.storeys, names }, undefined, 0, way, 'look', spot, 0.1);
    expect(state.segments[0].room).toBe(spot.room);
    expect(state.segments.at(-1)!.room).toBe(own.room[way.path.at(-1)!] || state.segments.at(-1)!.room);
  });
});
