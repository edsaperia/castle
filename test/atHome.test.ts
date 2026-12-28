// Why each castle of the campaign is empty, and until when (src/campaign/atHome.ts, #429).
import { describe, expect, it } from 'vitest';
import { AT_HOME, atHomeIn } from '../src/campaign/atHome';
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
      expect(why).toMatch(/^They’re all .*\buntil\b.*\.$/);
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
    expect(whoDoesWhat(PLAN, AT_HOME.houndsmoor.why).at(-1)).toEqual({ words: 'They’re all out hunting, until the horns come home. That gives us about four minutes.' });
    expect(whoDoesWhat(PLAN).at(-1)).toEqual({ words: 'About four minutes for all of it. If the time runs out, the plan is blown.' });
  });

  it('has a sound to end it that is made for that castle', () => {
    for (const { heard: { name } } of Object.values(AT_HOME)) expect(effectsIn(groupWith(name))).toContain(name);
    expect(groupWith('horn calls')).toBe('hunt');
  });
});
