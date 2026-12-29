// The first part of a long walk (docs/heist/short-walks.md), which ends where there is nothing to do: neither told as a stop nor counted as one.
import { describe, expect, it } from 'vitest';
import { endsWith, stopsOf, type Beat, type Plan } from '../src/heist/plan';
import type { NamedRoom } from '../src/heist/places';
import { toldOf } from './helpers/told';
import { outcomeOf } from '../src/tavern/briefing';
import type { Clock } from '../src/heist/clock';

const beat = (who: Beat['who'], room: string, more: Partial<Beat> = {}) => ({ kind: 'walk', who, round: 1, hour: 23, target: 10, where: { room, floor: 1 }, route: { path: [], length: 0, through: [] }, needs: [], leaves: [], ...more }) as unknown as Beat;
const half = beat('fox', 'study', { isHalfway: true });
const crown = beat('fox', 'top', { kind: 'pick up', item: { kind: 'Crown' } as Beat['item'], target: 30 });
const planOf = (...beats: Beat[]) => ({ seed: 1, crew: ['fox', 'mouse'], beats }) as unknown as Plan;
const names = new Map(['study', 'top', 'hall'].map((room) => [room, { name: `${room} room`, room } as unknown as NamedRoom]));

describe('a walk in two parts', () => {
  it('ends where the second does, though somebody else has a scene between', () => {
    expect([0, 1].map((i) => endsWith(planOf(half, crown), i))).toEqual([1, 1]);
    expect([0, 1, 2].map((i) => endsWith(planOf(half, beat('mouse', 'hall'), crown), i))).toEqual([2, 1, 2]);
  });
  it('is one stop, with the time of both', () => {
    const plan = planOf(beat('mouse', 'hall'), half, crown);
    expect(stopsOf(plan, [12, 8, 31]).map(({ beat: { where }, target, took }) => [where.room, target, took])).toEqual([['hall', 10, 12], ['top', 40, 39]]);
    expect(stopsOf(plan, [12, 8]).at(-1)!.took).toBeUndefined();
  });
  it('is one line of how the heist went', () => {
    const clock = { state: 'done', beat: 1, took: [8, 31], inBeat: 0 } as unknown as Clock;
    expect(outcomeOf(planOf(half, crown), clock, names).beats).toHaveLength(1);
  });
  it('is told as what the whole of it is for', () => {
    const { beats, words } = toldOf(planOf(half, crown), 0, names);
    expect(beats).toEqual([0, 1]);
    // The place where the first part ends is no more than a room on the way.
    expect(words.match(/study[^.]*\./g)).toEqual(['study room.']);
    expect(words).toMatch(/Through a study room\./);
    expect(words).toMatch(/^(?:Last of all|And to finish|And then, at last), .* And there’s the crown\.$/);
  });
  it('is told by itself where somebody else has a scene between its two parts', () => {
    const plan = planOf(half, beat('mouse', 'hall'), crown);
    expect([0, 1, 2].map((i) => toldOf(plan, i, names).beats)).toEqual([[0], [1], [2]]);
    expect(toldOf(plan, 0, names).words).toMatch(/study room/);
  });
});
