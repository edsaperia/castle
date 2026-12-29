// Why each castle of the campaign is empty, and until when (src/campaign/atHome.ts, #429).
import { describe, expect, it } from 'vitest';
import { inTheAir } from '../src/heist/scenes/inTheAir';
import { AT_HOME, atHomeIn, FAR_OFF } from '../src/campaign/atHome';
import { CASTLES } from '../src/campaign/castles';
import type { Plan } from '../src/heist/plan';
import { effectsIn, groupWith } from '../src/sounds/effects';
import { whoDoesWhat } from '../src/tavern/briefing';

const PLAN = { seed: 1, crew: ['fox'], beats: [{ who: 'fox', where: { room: 'a', floor: 1 }, target: 240, item: { kind: 'Crown' } }] } as unknown as Plan;

describe('why a castle is empty', () => {
  it('is told of every castle of the campaign, each with what ends it, short enough to be heard once', () => {
    expect(Object.keys(AT_HOME).sort()).toEqual(CASTLES.map(({ id }) => id).sort());
    const all = Object.values(AT_HOME);
    expect(new Set(all.map(({ why }) => why)).size).toBe(all.length);
    for (const { why, word, soon } of all) {
      if (soon) expect(soon.split(' ').length, soon).toBeLessThanOrEqual(7);
      expect(why).toMatch(/^(They’re|The geese are) all .*\buntil\b.*\.$/);
      expect(why.split(' ').length, why).toBeLessThanOrEqual(13);
      expect(word).toMatch(/^.{4,14}!$/);
    }
  });

  it('is said only at its own hour and in its own season', () => {
    expect(atHomeIn('belfry-crag', { time: 'noon', season: 'autumn' })).toBe(AT_HOME['belfry-crag']);
    expect(atHomeIn('belfry-crag', { time: 'dusk', season: 'autumn' })).toBeUndefined();
    expect(atHomeIn('bearbridge', { time: 'dusk', season: 'summer' })).toBeUndefined();
    expect(atHomeIn('bearbridge', { time: 'dusk', season: 'winter' })).toBe(AT_HOME.bearbridge);
    expect(atHomeIn(undefined, { time: 'night' })).toBeUndefined();
    // These have had their hour from the first.
    for (const { id, sky } of CASTLES) if (['mousehold', 'goosemere', 'foxhall'].includes(id)) expect(atHomeIn(id, sky), id).toBe(AT_HOME[id]);
  });

  it('is the last of the briefing, and the reason for the time there is', () => {
    expect(whoDoesWhat(PLAN, AT_HOME.houndsmoor.why).at(-1)).toEqual({ words: 'They’re all out hunting, until the horns come home.' });
    expect(whoDoesWhat(PLAN).at(-1)).toEqual({ words: 'If the time runs out, the plan is blown.' });
  });

  it('is seen coming in Houndsmoor too, for whoever plays without the sound', () => {
    expect(AT_HOME.houndsmoor.soon).toBe('That’s their horn.');
  });

  it('is heard on its way in every castle, nearer each time', () => {
    const louds = (['half', 'quarter', 30, 10] as const).map((when) => FAR_OFF[when]);
    expect(louds).toEqual([...louds].sort((a, b) => a - b));
    expect(new Set(louds).size).toBe(4);
    expect(louds[3]).toBeLessThan(1);
  });

  it('is another day than the tavern’s night, where a castle is robbed by day', () => {
    expect(inTheAir(true, true)).toBe('Tomorrow, then, by daylight. First, I’ll scale the wall.');
    expect(inTheAir(true, false)).toBe('Tomorrow, then, by daylight.');
    expect(inTheAir(false, true)).toBe('First, I’ll scale the wall.');
    expect(inTheAir(false, false)).toBe('');
  });

  it('has a sound to end it that is made for that castle', () => {
    for (const { heard: { name } } of Object.values(AT_HOME)) expect(effectsIn(groupWith(name))).toContain(name);
    expect(groupWith('horn calls')).toBe('hunt');
  });
});
