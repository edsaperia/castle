// What the narrator says at the tavern's table, and how a heist is said to have gone (src/tavern/briefing.ts).
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, firstHeistPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { doorWords, keyWords, passWords } from '../src/heist/links';
import type { NamedRoom } from '../src/heist/places';
import type { Beat, Plan } from '../src/heist/plan';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { CLOCK_LINE, itsMachines, outcomeOf, theJob, whoDoesWhat, type Line } from '../src/tavern/briefing';

const room = (id: string, name: string, isOnly = true) => ({ room: id, name, isOnly, short: name, isOnlyShort: isOnly }) as NamedRoom;
const NAMES = new Map([room('a', 'library'), room('b', 'guard room', false), room('c', 'crown room')].map((one) => [one.room, one]));
const beat = (who: Beat['who'], at: string, target: number, kind?: 'Book' | 'Crown') => ({ who, where: { room: at, floor: 1 }, target, ...(kind ? { item: { kind } } : {}) }) as Beat;
/** Three beats of 50, 60 and 70 s: the mouse's, the fox's and the fox's again. The bat has nothing to do. */
const PLAN = {
  seed: 1, crew: ['fox', 'mouse', 'bat'], beats: [beat('mouse', 'b', 50), beat('fox', 'a', 60, 'Book'), beat('fox', 'c', 70, 'Crown')],
  starts: [{ who: 'fox', by: 'over the wall' }, { who: 'mouse', by: 'in a chest' }, { who: 'bat', by: 'from above' }],
} as unknown as Plan;

describe('the briefing', () => {
  it('tells each of the crew their way in and what they are for, whoever is first first, and the time there is', () => {
    expect(whoDoesWhat(PLAN)).toEqual([
      { who: 'mouse', words: 'Our mouse will ride in at the gate, shut up in a chest.' },
      { who: 'fox', words: 'I’ll go over the wall. For the book, then the crown.' },
      { who: 'bat', words: 'Our bat will fly in, high up, and wait. We may need him yet.' },
      { words: 'If the time runs out, the plan is blown.' },
    ]);
  });

  it('says only what each of them goes for', () => {
    const beats = [beat('fox', 'a', 60, 'Book'), beat('fox', 'b', 60), { ...beat('fox', 'd', 60), friend: { who: 'mouse' } }] as Beat[];
    const lines = whoDoesWhat({ ...PLAN, crew: ['fox', 'bat'], beats });
    // Not the guard room, where there is nothing to be had.
    expect(lines[0]).toEqual({ who: 'fox', words: 'Old fox will go over the wall. For the book, then our mouse.' });
  });

  it('gives whoever takes nothing the reason they go, and never a room without one', () => {
    const link = (who: Beat['who'], kind: string, does: object) => ({ ...beat(who, 'b', 60), kind, links: [does] }) as unknown as Beat;
    const told = (own: Beat) => whoDoesWhat({ ...PLAN, crew: [own.who, 'dachshund'], beats: [beat(own.who, 'a', 50), own] })[0].words;
    expect(told(link('bat', 'walk', { kind: 'key', for: 'mouse', words: keyWords('bat', 'mouse') }))).toBe('Our bat will fly in, high up. He will take a key, so that our mouse can open a door.');
    // Fox is "I" all through a line, or old fox.
    expect(told(link('fox', 'unbar', { kind: 'door', for: 'mouse', words: doorWords('fox', 'mouse') }))).toBe('I’ll go over the wall. I’ll unbar a door, so that the mouse can come through.');
    expect(told(link('mouse', 'pass', { kind: 'key', for: 'fox', words: passWords('mouse', 'fox') }))).toBe('Our mouse will ride in at the gate, shut up in a chest. She will bring me the key.');
  });

  it('does not have whoever is locked up come in at the gate', () => {
    const beats = [{ ...beat('fox', 'b', 60), friend: { who: 'mouse' } }, beat('mouse', 'a', 60, 'Book')] as Beat[];
    expect(whoDoesWhat({ ...PLAN, crew: ['fox', 'bat'], beats }).map(({ words }) => words)).toEqual([
      'Old fox will go over the wall. For our mouse.', 'The bat will fly in, high up, and wait. We may need him yet.', 'If the time runs out, the plan is blown.',
    ]);
  });

  it('tells of a clock where there is one', () => {
    expect([itsMachines([{ name: 'clock' }]), itsMachines([{ name: 'treadwheel' }])]).toEqual([[{ words: CLOCK_LINE }], []]);
  });

  it('has a word on Mouse’s own door, where the plan has one', () => {
    const told = (doors: unknown) => whoDoesWhat({ ...PLAN, doors } as Plan).map(({ words }) => words);
    expect(told([{ isMouses: true }]).at(-2)).toBe('And our mouse has a door of her own. The rest of us wait for the big one.');
    expect(told([{}])).toEqual(told(undefined));
  });

  describe('for a real castle’s heist', () => {
    let own: FloorPlan;
    let dressed: DressedCastle;
    let plan: Plan;
    let [level, graph] = [] as unknown as [Level, NavGraph];
    // A step in each hook, for a slow machine took over the ten seconds of one for them all.
    beforeAll(() => { own = firstHeistPlan(settle({ floors: 4 }, 12), 12); });
    beforeAll(() => { dressed = dressCastle(own); });
    beforeAll(() => { level = createMeshLevel(castleSolids(dressed)); });
    beforeAll(() => { graph = buildNavGraph(dressed.storeys); for (const clear = clearJoins(graph, level); !clear(100);); });
    beforeAll(() => { plan = planFromAnswer(dressed, graph, level)!.plan; });

    it('is short enough to read, names no place that has no name, and gives everybody a line', () => {
      const lines = [{ words: theJob(12, dressed.storeys.plan) }, ...whoDoesWhat(plan)] as Line[];
      expect(lines.length).toBe(2 + plan.crew.length);
      expect(new Set(lines.map(({ who }) => who)).size).toBe(1 + plan.crew.length);
      for (const { words } of lines) {
        expect(words.length, words).toBeLessThan(170);
        expect(words).not.toMatch(/undefined|a room\b/);
      }
    });
  });
});

describe('how it went', () => {
  it('says the crown was won, and each beat’s time beside its target', () => {
    // 45 of 50, 70 of 60 and 60 of 70: 5 s late less 15 s early.
    const { words, beats } = outcomeOf(PLAN, { state: 'done', beat: 3, elapsed: 0, took: [45, 70, 60] }, NAMES);
    expect(words).toBe('We have the crown. 5 s ahead.');
    expect(beats).toEqual([
      { where: 'A guard room', took: '45 s', target: '50 s', isLate: false },
      { where: 'The library', took: '1:10', target: '1:00', isLate: true },
      { where: 'The crown room', took: '1:00', target: '1:10', isLate: false },
    ]);
  });

  it('after leaving or a scramble, says what came of it in a few words, what was carried out, and what each did', () => {
    // A salt cellar (15) and a reliquary (35): 50 in all. 45 of 50 and 70 of 60: 5 s behind.
    const story = { ending: 'Out after round 2 of 3, away with the golden salt cellar and the reliquary.', headline: 'Out after round 2 of 3.', left: 42.3, carried: ['Salt cellar', 'Reliquary'] as const, deeds: ['Old fox took the reliquary.'] };
    const { words, haul, deeds } = outcomeOf(PLAN, { state: 'done', beat: 2, elapsed: 0, took: [45, 70] }, NAMES, story);
    expect(words).toBe('Out after round 2 of 3. 0:43 to spare.');
    expect(haul).toEqual(['Golden salt cellar', 'Reliquary']);
    expect(deeds).toEqual(['Old fox took the reliquary.']);
  });

  it('adds nothing up for a plan that was blown, for it was thought of and not tried', () => {
    const story = { ending: '', headline: '', left: 0, carried: ['Reliquary'] as const, deeds: ['That one ran out of time round about the chapel.'], isBlown: true };
    expect(outcomeOf(PLAN, { state: 'done', beat: 2, elapsed: 0, took: [45, 70] }, NAMES, story)).toEqual({ words: 'Right. A clean sheet.', beats: [], deeds: story.deeds });
  });

  it('says a plan was blown, by how much, and leaves the beats that were not done without a time', () => {
    const { words, beats } = outcomeOf(PLAN, { state: 'blown', beat: 1, elapsed: 90, took: [50] }, NAMES);
    expect(words).toBe('The plan is blown: 30 s behind.');
    expect(beats.map(({ took }) => took)).toEqual(['50 s', undefined, undefined]);
  });
});
