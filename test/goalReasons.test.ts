// What a scene is for, where its room or its machine alone would not say (#407): two players at Owlscar were told of a lift
// where the clock opens the vault too, and of a bedchamber where the silver star globes were. Plain data.
import { expect, it } from 'vitest';
import type { Beat, Plan } from '../src/heist/plan';
import { SET_KINDS } from '../src/heist/loot';
import { toldOf } from './helpers/told';
import { ANOTHER_WAY, doneWords } from '../src/heist/scenes/words';

const mends = { who: 'mouse', kind: 'mend', round: 2, hour: 1, where: { room: 'stair', floor: 3 }, links: [{ kind: 'lift', for: 'dachshund', beat: 1, words: 'The mouse sets the lift going.' }] };
const walks = { who: 'fox', kind: 'walk', round: 3, hour: 2, where: { room: 'bedchamber', floor: 3 } };
const vault = (by: number) => ({ lock: 'strongroom', opener: 'clock', by, for: 1 });
const planOf = (beats: object[], more: object = {}) => ({ seed: 4, beats: beats as unknown as Beat[], ...more }) as unknown as Plan;

it('says of the clock that it opens the vault, where it does, and else only what it does for the lift', () => {
  const [lift, vaultToo] = [/ sets it going, so that (?:the|our) dog(?: friend)? can ride up in the lift\./, /And when it strikes, it opens the vault\./];
  const words = (more?: object) => toldOf(planOf([mends, walks], more), 0).words;
  for (const all of [words({ doors: [vault(0)] }), words({ doors: [vault(1)] }), words()]) expect(all).toMatch(new RegExp(lift, 'i'));
  expect(words({ doors: [vault(0)] })).toMatch(vaultToo);
  for (const none of [words({ doors: [vault(1)] }), words()]) expect(none).not.toMatch(vaultToo);
});

it('says of a walk to a piece of the set that it is for the set', () => {
  const set = (room: string, round = 3) => ({ set: { kind: 'Star globe', round, pieces: [{ room, at: { x: 0, y: 0, z: 0 } }] } });
  const words = (more: object, beat: object = walks) => toldOf(planOf([mends, beat], more), 1).words;
  expect(words(set('bedchamber'))).toMatch(/ There’s a silver star globe on the way, too\.$/);
  for (const other of [set('library'), set('bedchamber', 4), {}]) expect(words(other)).not.toContain('star globe');
  expect(SET_KINDS).toContain('Star globe');
});

it('says of a clock that was left as it stood nothing that it does', () => {
  const plan = planOf([mends, walks]);
  expect(doneWords(plan, 0, new Map(), true)).toBe(ANOTHER_WAY);
  expect(doneWords(plan, 0, new Map())).toBe('The mouse sets the lift going.');
});

it('says of a key whom it is for, and where it hangs; and so tells it from the keys off a sleeper’s hook (#408)', () => {
  const key = { who: 'mouse', kind: 'key', round: 1, hour: 2, where: { room: 'guard room', floor: 1 }, links: [{ kind: 'key', for: 'fox', beat: 2, words: 'The mouse takes a key.' }] };
  const keys = [{ room: 'guard room', at: { x: 0, y: 0, z: 0 }, door: 0, hands: [{ who: 'mouse', beat: 1 }, { who: 'fox', beat: 1 }] }];
  expect(toldOf(planOf([{ ...walks, round: 1, hour: 1, game: { name: 'paw' } }, key], { keys }), 1).words).toMatch(/ She brings me the key from there, for a locked door\.$/);
  const later = [{ ...keys[0], hands: [{ who: 'mouse', beat: 1 }, { who: 'fox', beat: 2 }] }];
  expect(toldOf(planOf([walks, key, walks], { keys: later }), 1).words).toMatch(/ She takes a key in there, for me\.$/);
});
