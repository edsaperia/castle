import { describe, expect, it } from 'vitest';
import { fitDisplay, fitWeaponRack, SHIELD_FORMS, WEAPONS, weaponsOf, type Display } from '../src/armsFitting';

// Every number here is in grid units (2 m) and worked out by hand from the sizes in docs/ARMS.md.
const near = (value: number) => expect.closeTo(value, 4);
const ANY = { width: 9, height: 9 };

describe('a display of arms', () => {
  it.each<[Display, { width: number; height: number }]>([
    [{ kind: 'Shield', shield: 'Heater shield' }, { width: 0.3, height: 0.36 }],
    [{ kind: 'Shield', shield: 'Kite shield' }, { width: 0.28, height: 0.56 }],
    // As wide as its cross-guard.
    [{ kind: 'Weapon', weapon: 'Sword' }, { width: 0.12, height: 0.62 }],
    // Its blade 0.095 before the shaft, and its spike 0.07 behind.
    [{ kind: 'Weapon', weapon: 'Halberd' }, { width: 0.165, height: 1 }],
    // Leaning 43 degrees, the round pommels are widest, 0.014 past a middle that is 0.296 along: 0.296 sin + 0.014 =
    // 0.21587 out, and 0.296 cos + 0.014 = 0.23047 down. The points are 0.31 cos = 0.22672 up. The shield is well within.
    [{ kind: 'Crossed weapons', weapon: 'Sword', shield: 'Heater shield' }, { width: 0.43173, height: 0.45719 }],
    // The lowest pair, at 72 degrees, is widest: 0.5 sin + 0.0085 cos = 0.47815 out. The steepest, at 20, is tallest:
    // 0.5 cos = 0.46985 up, and 0.0085 sin more, 0.47275, down.
    [{ kind: 'Trophy', weapon: 'Spear', shield: 'Heater shield' }, { width: 0.95631, height: 0.9426 }],
  ])('%o is as large as its parts, turned', (display, { width, height }) => {
    expect(fitDisplay(ANY, display)).toEqual({ width: near(width), height: near(height) });
  });

  it('is nothing on a wall too narrow or too low for it', () => {
    const shield: Display = { kind: 'Shield', shield: 'Heater shield' };
    expect(fitDisplay({ width: 0.3, height: 0.36 }, shield)).toBeDefined();
    expect(fitDisplay({ width: 0.29, height: 1 }, shield)).toBeUndefined();
    expect(fitDisplay({ width: 1, height: 0.35 }, shield)).toBeUndefined();
  });

  it('is the same on the left as on the right, with each weapon in its own layer', () => {
    for (const weapon of ['Sword', 'Spear'] as const) {
      const placed = weaponsOf({ kind: 'Trophy', weapon, shield: 'Round shield' });
      expect(placed.map(({ layer }) => layer)).toEqual([0, 1, 2, 3, 4, 5]);
      for (const { weapon: own, lean, isTurned } of placed) expect(placed.some((other) => other.weapon === own && other.lean === -lean && other.isTurned !== isTurned)).toBe(true);
    }
  });

  it('is offered for every form of shield and every weapon', () => {
    for (const shield of SHIELD_FORMS) for (const weapon of WEAPONS) expect(fitDisplay(ANY, { kind: 'Crossed weapons', shield, weapon })).toBeDefined();
  });
});

describe('a weapon rack', () => {
  it.each([
    // Its posts are 0.08 together, and each weapon has 0.12. A spear of 1 stands 0.04 off the floor.
    [0.5, { weapons: 3, width: near(0.44), height: near(1.04) }],
    [1.2, { weapons: 9, width: near(1.16), height: near(1.04) }],
    [5, { weapons: 9, width: near(1.16), height: near(1.04) }],
  ])('along %d holds as many as fit', (width, fit) => {
    expect(fitWeaponRack({ width, height: 1.2 })).toEqual(fit);
  });

  it('is nothing where three weapons do not fit, or the wall is lower than a spear', () => {
    expect(fitWeaponRack({ width: 0.43, height: 1.2 })).toBeUndefined();
    expect(fitWeaponRack({ width: 1.2, height: 1.03 })).toBeUndefined();
  });
});
