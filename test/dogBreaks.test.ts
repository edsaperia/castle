// Where Dog can be sent to break a way open for somebody else (src/heist/dogBreaks.ts).
import { describe, expect, it } from 'vitest';
import { BREAK, breakWords, everyBreakLine, findBreak, type Break } from '../src/heist/dogBreaks';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

// Two in which she can be, and one in which every such doorway is too far for her.
describe.each([[1, true], [20, true], [5, false]])('Dog in the heist’s castle %i', (seed, canBeSent) => {
  let castle: HeistCastle;
  heistInHooks(seed, (own) => { castle = own; });
  it(canBeSent ? 'is sent to a doorway that another goes through later, and nobody before' : 'is sent nowhere', () => {
    const { plan, graph, dressed, level } = castle;
    const search = findBreak(plan, graph, dressed, level);
    let step = search.next();
    while (!step.done) step = search.next();
    const found: Break | undefined = step.value;
    expect(found !== undefined).toBe(canBeSent);
    if (!found) return;
    const { route, need, from, to, laid } = found;
    const way = route.path.at(-2)!;
    // Its doorway is the one the ram is laid at, between those two rooms.
    expect(Math.hypot(graph.x[way] - laid.place.at.x, graph.y[way] + laid.place.at.z)).toBeLessThan(0.05);
    expect([graph.room[route.path.at(-3)!], graph.room[route.path.at(-1)!]]).toEqual([from, to]);
    // They come to it from her side, so what she breaks open is before them.
    const theirs = plan.beats[need].route.path;
    const k = theirs.indexOf(way);
    expect([graph.room[theirs[k - 1]], graph.room[theirs[k + 1]]]).toEqual([from, to]);
    expect(plan.beats[need].who).not.toBe('dachshund');
    for (const before of plan.beats.slice(0, need)) expect(before.route.path).not.toContain(way);
    // She sets out from where she is then, and goes through it once.
    const last = plan.beats.slice(0, need).filter(({ who }) => who === 'dachshund').at(-1);
    expect(route.path[0]).toBe(last ? last.route.path.at(-1) : plan.starts!.find(({ who }) => who === 'dachshund')!.node);
    expect(route.path.filter((id) => id === way)).toHaveLength(1);
    expect(route.length).toBeLessThan(BREAK.farthest + 5);
  });
});

it('is told by Fox, who is I', () => {
  expect(breakWords('fox', 'stones')).toBe('Dog breaks through a wall, so that I can come through.');
  expect(breakWords('mouse', 'door')).toBe('Dog shoulders a door open, so that Mouse can come through.');
  expect(new Set(everyBreakLine()).size).toBe(7);
});
