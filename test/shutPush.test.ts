import { describe, expect, it } from 'vitest';
import { settle } from '../src/castle/wish';
import type { DressedCastle } from '../src/castle/dressCastle';
import { dressedInHooks } from './helpers/castleInHooks';
import { hasGiven, PUSH, pushedAgainst, pushTick, toldOf, wantsOf } from '../src/castle/shutPush';
import type { ShutWay } from '../src/castle/shutWays';
import { SHUT_WORDS } from '../src/heist/shutWords';

// A door 2 wide (half 1), 0.2 thick, its foot at plan (10, 5), floor 0, the way through it along plan +y, which is world -z.
const door: ShutWay = { at: [10, 5, 0], out: [0, 1], half: 1, high: 2, thick: 0.2, wants: 'key' };
// Facing plan +y is facing world -z: yaw 0. Facing plan -y: yaw π.
const north = 0;
const south = Math.PI;

describe('pushing at something shut', () => {
  it('finds the way stood against and faced, from either side', () => {
    // Plan (10, 4.6): 0.3 short of its face at y 4.9; world z = -4.6.
    const pushed = pushedAgainst([door], { x: 10, y: 0, z: -4.6, yaw: north });
    expect(pushed?.way).toBe(door);
    // The spot on its face before them: plan (10, 4.9), so world z -4.9, at chest height.
    expect(pushed?.at.x).toBeCloseTo(10);
    expect(pushed?.at.z).toBeCloseTo(-4.9);
    expect(pushed?.at.y).toBeCloseTo(0.45);
    // From beyond: plan y 5.4, facing back.
    const back = pushedAgainst([door], { x: 10.5, y: 0, z: -5.4, yaw: south });
    expect(back?.at.z).toBeCloseTo(-5.1);
    expect(back?.at.x).toBeCloseTo(10.5);
  });

  it('does not find one turned from, too far, beside it or on another floor', () => {
    expect(pushedAgainst([door], { x: 10, y: 0, z: -4.6, yaw: south })).toBeUndefined();
    // Sideways along it: facing plan +x is yaw -π/2.
    expect(pushedAgainst([door], { x: 10, y: 0, z: -4.6, yaw: -Math.PI / 2 })).toBeUndefined();
    // 0.7 short of its face, over the reach of 0.6.
    expect(pushedAgainst([door], { x: 10, y: 0, z: -4.2, yaw: north })).toBeUndefined();
    // Past its end: 1.3 along.
    expect(pushedAgainst([door], { x: 11.3, y: 0, z: -4.6, yaw: north })).toBeUndefined();
    expect(pushedAgainst([door], { x: 10, y: 4, z: -4.6, yaw: north })).toBeUndefined();
  });

  it('gives once it has been pushed for a while, and again later, never every tick', () => {
    const against = pushedAgainst([door], { x: 10, y: 0, z: -4.6, yaw: north })!;
    let state = { since: 0 } as ReturnType<typeof pushTick>;
    expect(hasGiven(state)).toBe(false);
    const gave: number[] = [];
    for (let k = 1; k <= 240; k++) { state = pushTick(state, against, true, 1 / 60); if (state.gives) gave.push(k); }
    // 0.35 s is tick 21; then every 3 s: 3.35 s is tick 201.
    expect(gave).toEqual([21, 201]);
    expect(hasGiven(state)).toBe(true);
    expect(PUSH.holds).toBe(0.35);
    // Letting go starts it again.
    expect(pushTick(state, against, false, 1 / 60)).toEqual({ since: 0 });
  });

  it('says what it wants, or that it is not on the way, with nobody named', () => {
    expect(SHUT_WORDS[toldOf(wantsOf(door), true)]).toBe('Locked. It wants a key.');
    expect(SHUT_WORDS[toldOf(wantsOf(door), false)]).toBe('Shut. And not our way.');
    expect(SHUT_WORDS[toldOf(undefined, true)]).toBe('Shut fast.');
    // Our dog is not told that a thing wants our dog, but that it is hers, in its turn.
    expect(SHUT_WORDS[toldOf('dog', true, 'dachshund')]).toBe('Shut fast. That one is ours to shift, when its turn comes.');
    expect(toldOf('dog', true, 'fox')).toBe('dog');
    for (const line of Object.values(SHUT_WORDS)) expect(line).not.toMatch(/\b(Mouse|Bat|Dog|Fox)\b/);
  });

  it('reads a link door by its lock, and a barred one by the side it is pushed from', () => {
    const link = { at: [10, 5, 0] as [number, number, number], out: [0, 1] as [number, number], half: 1, high: 2, thick: 0.2, by: 2 };
    expect(wantsOf({ ...link, lock: 'key' })).toBe('key');
    expect(wantsOf({ ...link, lock: 'ram' })).toBe('dog');
    expect(wantsOf({ ...link, isMouses: true })).toBe('mouse');
    // Barred on its +y side (world z below -5): from plan y 4.6 it wants somebody over there; from 5.4 it is theirs to lift.
    expect(wantsOf(link, { x: 10, z: -4.6 })).toBe('other side');
    expect(wantsOf(link, { x: 10, z: -5.4 })).toBeUndefined();
  });
});

describe('a door that leads nowhere', () => {
  const castles: DressedCastle[] = [];
  for (const seed of [102, 104]) dressedInHooks(settle({}, seed), seed, false, (own) => { castles.push(own); });

  it('gives as any shut thing does, and is said to be shut and not our way: a player pushed one for four seconds and it said nothing (#414)', () => {
    let blind = 0;
    for (const { doors, storeys } of castles) {
      for (const { floor, cell, side } of doors.blind.values()) {
        const [{ from, to }, centre] = [storeys.cells.get(cell)!.sides[side], storeys.cells.get(cell)!.centre];
        const foot = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
        const far = Math.hypot(centre[0] - foot[0], centre[1] - foot[1]);
        // A body's width and a little out from the wall, facing it.
        const [ux, uy] = [(centre[0] - foot[0]) / far, (centre[1] - foot[1]) / far];
        const against = pushedAgainst(doors.neverOpen, { x: foot[0] + ux * 0.32, y: (floor - 1) * 2, z: -(foot[1] + uy * 0.32), yaw: Math.atan2(ux, -uy) });
        expect(against?.way.isNoWay, `${floor} ${cell} ${side}`).toBe(true);
        expect(SHUT_WORDS[toldOf(wantsOf(against!.way), false)]).toBe('Shut. And not our way.');
        blind++;
      }
    }
    expect(blind).toBeGreaterThan(10);
  });
});
