// The crossbow brought into somebody else's scene (docs/MINIGAMES.md, *The shot*): Fox is seen to take it up, with whoever's
// scene it is by him, before anything counts, and the picture goes back to them where they stood.
import { expect, it } from 'vitest';
import type { OpenCastle } from '../src/castle/createCastle';
import { NOTHING_ASKED } from '../src/minigames/frame';
import type { Playing } from '../src/minigames/minigame';
import { broughtBy } from '../src/minigames/shot/brought';
import { shot } from '../src/minigames/shot/onPage';
import { BROUGHT } from '../src/minigames/shot/words';
import { fits } from '../src/play/body';
import { heistsInHooks } from './helpers/heistCastles';

const castles = heistsInHooks(1);

it('is taken up by Fox before the mouse, and she goes on from where she stood', () => {
  const [{ dressed, level }] = castles();
  const [round, seed, room] = [1, 5, undefined] as const;
  const castle = { dressed, level } as unknown as OpenCastle;
  const [plain, brought]: readonly Playing[] = [shot.begin(castle, round, seed, room)!, broughtBy(castle, round, seed, room, 'mouse')!];
  expect([plain.who, brought.who, brought.isCutTo]).toEqual([undefined, 'fox', true]);
  expect(brought.says.now).toBe(BROUGHT);
  // First as he comes, with his paws empty; then with the bow up; and nothing to press.
  expect([brought.body.doing.aim, brought.button, brought.aim]).toEqual([undefined, '', undefined]);
  const [friend] = brought.friends!;
  expect(friend.who).toBe('mouse');
  expect(fits(level, friend.at)).toBe(true);
  expect(brought.ends).toEqual(friend.at);
  // The camera looks at his face, from before him.
  const { x, z, yaw } = brought.body;
  const eye = brought.camera(1 / 60);
  expect((eye.x - x) * -Math.sin(yaw) + (eye.z - z) * -Math.cos(yaw)).toBeGreaterThan(0);
  for (let i = 0; i < 90; i++) brought.tick(1 / 60, NOTHING_ASKED);
  expect(brought.body.doing.aim).toBeDefined();
  expect(brought.seconds).toBe(0);
  for (let i = 0; i < 90; i++) brought.tick(1 / 60, NOTHING_ASKED);
  expect(brought.button).not.toBe('');
  expect(brought.seconds).toBeGreaterThan(0);
  expect(brought.says.now).not.toBe(BROUGHT);
});
