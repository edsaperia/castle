// The camera leans over the shoulder of whoever walks up to the great prize that their beat is for (src/heist/beforePrize.ts).
import { expect, it } from 'vitest';
import { isBeforePrize } from '../src/heist/beforePrize';
import type { Beat } from '../src/heist/plan';

const prize = { item: { kind: 'Orrery', at: { x: 0, y: 0.6, z: -3 } } } as unknown as Beat;
const open = { cast: () => undefined };
/** So far from it, so far to one side, facing down -z but for a turn. */
const from = (far: number, aside = 0, yaw = 0) => ({ x: aside, y: 0, z: -3 + far, yaw });

it('is so for whoever comes at it from some metres off, and not from further, beside it, past it or turned away', () => {
  expect([3, 1, 0.5].map((far) => isBeforePrize(prize, from(far), open))).toEqual([true, true, true]);
  expect([from(5), from(2, 0.8), from(-1), from(2, 0, Math.PI), from(2, 0, 1)].map((at) => isBeforePrize(prize, at, open))).toEqual([false, false, false, false, false]);
});

it('is not so through a wall, on another floor, or for what is no great prize or no thing at all', () => {
  expect(isBeforePrize(prize, from(2), { cast: () => ({}) as never })).toBe(false);
  expect(isBeforePrize(prize, { ...from(2), y: 2 }, open)).toBe(false);
  expect(isBeforePrize({ item: { ...prize.item!, kind: 'Astrolabe' } }, from(2), open)).toBe(false);
  expect(isBeforePrize(undefined, from(2), open)).toBe(false);
});
