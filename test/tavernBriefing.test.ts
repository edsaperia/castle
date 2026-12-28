// What the narrator says at the tavern's table, and how a heist is said to have gone (src/tavern/briefing.ts).
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, firstHeistPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins } from '../src/guards/navigation';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { nameRooms, type NamedRoom } from '../src/heist/places';
import type { Beat, Plan } from '../src/heist/plan';
import { createMeshLevel } from '../src/player/meshLevel';
import { DEFAULT_RECIPE, type Hoard } from '../src/recipe/recipe';
import { CLOCK_LINE, itsMachines, outcomeOf, theCastle, whoDoesWhat } from '../src/tavern/briefing';

const room = (id: string, name: string, isOnly = true) => ({ room: id, name, isOnly, short: name, isOnlyShort: isOnly }) as NamedRoom;
const NAMES = new Map([room('a', 'library'), room('b', 'guard room', false), room('c', 'crown room')].map((one) => [one.room, one]));
const beat = (who: Beat['who'], at: string, target: number, kind?: 'Book' | 'Crown') => ({ who, where: { room: at, floor: 1 }, target, ...(kind ? { item: { kind } } : {}) }) as Beat;
/** Three beats of 50, 60 and 70 s: the mouse's, the fox's and the fox's again. The bat has nothing to do. */
const PLAN = {
  seed: 1, crew: ['fox', 'mouse', 'bat'], beats: [beat('mouse', 'b', 50), beat('fox', 'a', 60, 'Book'), beat('fox', 'c', 70, 'Crown')],
  starts: [{ who: 'fox', by: 'over the wall' }, { who: 'mouse', by: 'in a chest' }, { who: 'bat', by: 'from above' }],
} as unknown as Plan;

describe('the briefing', () => {
  it('begins with the castle and its great prize, from the floor plan alone', () => {
    const said = (hoard: Hoard) => theCastle({ seed: 1, recipe: { ...DEFAULT_RECIPE, siteKind: 'crag', floors: 5, curtainWall: 'concentric', hoard } }).map(({ words }) => words);
    expect(said('foxhall')).toEqual(['Tonight, this castle, up on its crag. Its crown is in the room at the top. By morning it is to be on this table.']);
    expect(said('goosemere')).toEqual(['Tonight, this castle, up on its crag. The Golden Egg is in the room at the top. By morning it is to be on this table.']);
  });

  it('then tells each of the crew their way in and their rooms, whoever is first first, and the time there is', () => {
    expect(whoDoesWhat(PLAN, NAMES)).toEqual([
      { who: 'mouse', words: 'Mouse rides in at the gate, shut up in a chest.' },
      { who: 'fox', words: 'Fox goes over the wall. The library, for the book; then the crown room, for the crown.' },
      { who: 'bat', words: 'Bat flies in, high up, and waits. We may need him yet.' },
      { words: 'About three minutes for all of it. If the time runs out, the plan is blown.' },
    ]);
  });

  it('says first who is locked up, and only what each of them goes for', () => {
    const beats = [beat('fox', 'a', 60, 'Book'), beat('fox', 'b', 60), { ...beat('fox', 'd', 60), friend: { who: 'mouse' } }] as Beat[];
    const lines = whoDoesWhat({ ...PLAN, crew: ['fox'], beats }, new Map([...NAMES, ['d', room('d', 'dungeon')]]));
    expect(lines[0]).toEqual({ words: 'And they have Mouse in the dungeon. Mouse comes home too.' });
    // Not the guard room, where there is nothing to be had.
    expect(lines[1]).toEqual({ who: 'fox', words: 'Fox goes over the wall. The library, for the book; then the dungeon, for Mouse.' });
  });

  it('gives whoever takes nothing the reason they go, and never a room without one', () => {
    const link = (who: Beat['who'], kind: string, does: object) => ({ ...beat(who, 'b', 60), kind, links: [does] }) as unknown as Beat;
    const told = (own: Beat) => whoDoesWhat({ ...PLAN, crew: [own.who], beats: [beat(own.who, 'a', 50), own] }, NAMES)[0].words;
    expect(told(link('bat', 'walk', { kind: 'key', for: 'mouse', words: '' }))).toBe('Bat flies in, high up. Bat takes a key, so that Mouse can open a door.');
    // Fox by one name in one line, and a door for him.
    expect(told(link('fox', 'unbar', { kind: 'door', for: 'mouse', words: '' }))).toBe('Fox goes over the wall. Fox unbars a door, so that Mouse can come through.');
    expect(told(link('mouse', 'pass', { kind: 'key', for: 'fox', words: '' }))).toBe('Mouse rides in at the gate, shut up in a chest. Mouse brings me the key.');
  });

  it('does not have whoever is locked up come in at the gate', () => {
    const beats = [{ ...beat('fox', 'b', 60), friend: { who: 'mouse' } }, beat('mouse', 'a', 60, 'Book')] as Beat[];
    expect(whoDoesWhat({ ...PLAN, crew: ['fox'], beats }, NAMES).map(({ words }) => words)).toEqual([
      'And they have Mouse in the dungeon. Mouse comes home too.', 'Fox goes over the wall. A guard room, for Mouse.', 'About two minutes for all of it. If the time runs out, the plan is blown.',
    ]);
  });

  it('tells of a clock where there is one', () => {
    expect([itsMachines([{ name: 'clock' }]), itsMachines([{ name: 'treadwheel' }])]).toEqual([[{ words: CLOCK_LINE }], []]);
  });

  it('has a word on Mouse’s own door, where the plan has one', () => {
    const told = (doors: unknown) => whoDoesWhat({ ...PLAN, doors } as Plan, NAMES).map(({ words }) => words);
    expect(told([{ isMouses: true }]).at(-2)).toBe('And Mouse has a door of her own. The rest of us wait for the big one.');
    expect(told([{}])).toEqual(told(undefined));
  });

  describe('for a real castle’s heist', () => {
    let dressed: DressedCastle;
    let plan: Plan;
    beforeAll(() => {
      dressed = dressCastle(firstHeistPlan(settle({ floors: 4 }, 12), 12));
      const level = createMeshLevel(castleSolids(dressed));
      const graph = buildNavGraph(dressed.storeys);
      for (const clear = clearJoins(graph, level); !clear(100););
      plan = planFromAnswer(dressed, graph, level)!.plan;
    });

    it('is short enough to read, names no place that has no name, and gives everybody a line', () => {
      const lines = [...theCastle(dressed.storeys.plan), ...whoDoesWhat(plan, nameRooms(dressed))];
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

  it('after leaving or a scramble, says what came of it in a few words, what was carried out with its worth, and what each did', () => {
    // A salt cellar (15) and a reliquary (35): 50 in all. 45 of 50 and 70 of 60: 5 s behind.
    const story = { ending: 'Out after round 2 of 3, away with the golden salt cellar and the reliquary, worth 80 coins.', headline: 'Out after round 2 of 3.', left: 42.3, carried: ['Salt cellar', 'Reliquary'] as const, deeds: ['Fox took the reliquary.'] };
    const { words, haul, deeds } = outcomeOf(PLAN, { state: 'done', beat: 2, elapsed: 0, took: [45, 70] }, NAMES, story);
    expect(words).toBe('Out after round 2 of 3. 0:43 to spare.');
    expect(haul).toEqual({ things: [{ name: 'Golden salt cellar', worth: 45 }, { name: 'Reliquary', worth: 35 }], worth: 80 });
    expect(deeds).toEqual(['Fox took the reliquary.']);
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
