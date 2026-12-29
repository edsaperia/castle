// What a scene is for, where its room or its machine alone would not say (#407): two players at Owlscar were told of a lift
// where the clock opens the vault too, and of a bedchamber where the silver star globes were. Plain data.
import { expect, it } from 'vitest';
import type { Beat, Plan } from '../src/heist/plan';
import { SET_KINDS } from '../src/heist/loot';
import { CLOCK_DOES, liftDoes } from '../src/heist/liftWords';
import { everyGoal, goalOf } from '../src/heist/scenes/goals';
import { ANOTHER_WAY, doneWords } from '../src/heist/scenes/words';

const mends = { who: 'mouse', kind: 'mend', round: 2, hour: 1, where: { room: 'stair', floor: 3 }, links: [{ kind: 'lift', for: 'dachshund', beat: 1, words: 'The mouse sets the lift going.' }] };
const walks = { who: 'fox', kind: 'walk', round: 3, hour: 2, where: { room: 'bedchamber', floor: 3 } };
const vault = (by: number) => ({ lock: 'strongroom', opener: 'clock', by, for: 1 });
const planOf = (beats: object[], more: object = {}) => ({ seed: 4, beats: beats as unknown as Beat[], ...more }) as unknown as Plan;

it('says of the clock that it opens the vault, where it does, and else only what it does for the lift', () => {
  expect(goalOf(planOf([mends, walks], { doors: [vault(0)] }), 0, new Map()).does).toBe(CLOCK_DOES);
  expect(goalOf(planOf([mends, walks], { doors: [vault(1)] }), 0, new Map()).does).toBe(liftDoes('dachshund'));
  expect(goalOf(planOf([mends, walks]), 0, new Map()).does).toBe(liftDoes('dachshund'));
  expect(everyGoal([], [])).toContain(goalOf(planOf([mends, walks], { doors: [vault(0)] }), 0, new Map()).words);
});

it('says of a walk to a piece of the set that it is for the set', () => {
  const set = (room: string, round = 3) => ({ set: { kind: 'Star globe', round, pieces: [{ room }] } });
  const does = (more: object, beat: object = walks) => goalOf(planOf([mends, beat], more), 1, new Map());
  expect(does(set('bedchamber')).words).toMatch(/ I’ll gather the silver star globes\.$/);
  expect(everyGoal([], [])).toContain(does(set('bedchamber')).words);
  for (const other of [set('library'), set('bedchamber', 4), {}]) expect(does(other).does).not.toContain('star globe');
  expect(does(set('bedchamber'), { ...walks, friend: { who: 'mouse' } }).does).not.toContain('star globe');
  expect(SET_KINDS).toContain('Star globe');
});

it('says of a clock that was left as it stood nothing that it does', () => {
  const plan = planOf([mends, walks]);
  expect(doneWords(plan, 0, new Map(), true)).toBe(ANOTHER_WAY);
  expect(doneWords(plan, 0, new Map())).toBe('The mouse sets the lift going.');
});

it('says of a key, after the keys off a sleeper’s hook for the door ahead, that it is for another door (#408)', () => {
  const key = { who: 'mouse', kind: 'key', round: 1, hour: 2, where: { room: 'guard room', floor: 1 }, links: [{ kind: 'key', for: 'fox', beat: 2, words: 'The mouse takes a key.' }] };
  const after = (game?: object) => goalOf(planOf([{ ...walks, round: 1, hour: 1, ...(game && { game }) }, key]), 1, new Map());
  expect(after({ name: 'paw' }).words).toMatch(/ will take a key, so that I can open another door\.$/);
  expect(everyGoal([], [])).toContain(after({ name: 'paw' }).words);
  for (const other of [undefined, { name: 'fit' }, { name: 'paw', laid: { takes: 'bell' } }]) expect(after(other).does).toBe('takes a key, so that I can open a door');
});
