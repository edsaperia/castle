// The mouse out of her chest (src/heist/climbOut.ts), and what a mousehole is to a heist (src/heist/holeWords.ts).
import { describe, expect, it } from 'vitest';
import type { HoleSpot } from '../src/castle/holeEyes';
import { climbOut, comesOutOf, isInJump } from '../src/heist/climbOut';
import { chestBy } from '../src/heist/chestBy';
import { openingShot } from '../src/heist/scenes/shots';
import { createFollowCamera } from '../src/player/followCamera';
import { placePlayer } from '../src/player/movement';
import { createWalk } from '../src/player/walk';
import { firstHeistInHooks, type HeistCastle } from './helpers/heistCastles';
import { holeFor } from '../src/heist/holeWords';
import type { Plan } from '../src/heist/plan';
import { openChest } from '../src/props/cart';
import { metres } from '../src/scale';

/** How high the front of the chest is as it is drawn: 0.3 m and more towards her from its middle. */
const front = (() => {
  const at = openChest().getAttribute('position');
  return metres(Math.max(...Array.from({ length: at.count }, (_, i) => (at.getZ(i) > 0.3 ? at.getY(i) : 0))));
})();
const TO = { x: 0, y: 0, z: 0 };
/** So far off along +x, its open front towards her: a turn of -90 degrees. */
const chestAt = (far: number) => ({ x: metres(far), y: 0, z: 0, turn: -Math.PI / 2 });

describe('the mouse out of the chest that she came in', () => {
  it('is down in it at first, looks out, and is up on her feet in it', () => {
    const at = (share: number) => climbOut(chestAt(1.35), TO, share)!;
    expect(at(0)).toMatchObject({ x: metres(1.35), z: 0, standing: true, crouching: true });
    expect(at(0).y).toBeLessThan(at(0.18).y);
    expect(at(0.18).y).toBeLessThan(at(0.32).y);
    // Facing -x, where she is going: somebody with a yaw of 90 degrees looks that way.
    expect([-Math.sin(at(0).facing), -Math.cos(at(0).facing)]).toEqual([expect.closeTo(-1, 9), expect.closeTo(0, 9)]);
  });
  it('clears its front, wherever it stands within a jump of her, and lands where she begins', () => {
    for (const far of [1.15, 1.35, 1.6]) {
      expect(isInJump(chestAt(far), TO)).toBe(true);
      // Its front is 0.375 m from its middle, and as high as it is drawn.
      for (let share = 0.32; share < 0.54; share += 0.0005) {
        const { x, y, standing } = climbOut(chestAt(far), TO, share)!;
        const off = far - x / metres(1);
        if (off > 0.32 && off < 0.4) expect([y > front, standing], `${far} at ${share}`).toEqual([true, false]);
      }
      expect(climbOut(chestAt(far), TO, 0.5399)!.y).toBeLessThan(0.01);
      expect(climbOut(chestAt(far), TO, 0.54)).toBeUndefined();
    }
    expect(isInJump(chestAt(1.9), TO)).toBe(false);
  });
});

describe('the picture that opens on her in castles as they are', () => {
  const chestIn = ({ plan, level, graph }: HeistCastle) => {
    const start = plan.starts?.find(({ who }) => who === 'mouse');
    const way = plan.beats.find(({ who }) => who === 'mouse')?.route.path ?? [];
    const chest = chestBy(level, start, way.slice(0, 12).map((id) => ({ x: graph.x[id], z: -graph.y[id] })));
    return chest && start && isInJump(chest, start.at) ? { chest, start, level } : undefined;
  };
  let found: readonly NonNullable<ReturnType<typeof chestIn>>[] = [];
  firstHeistInHooks({ what: 'a mouse with her chest within a jump', least: 4, among: 9, has: chestIn }, (_, __, all) => { found = all; });

  it('has her in sight, and never in its face, from the chest until she is out of it, and ends where it always did', () => {
    for (const { chest, start: { at: to, yaw }, level } of found) {
      const player = { ...placePlayer(to.x, to.y, to.z, yaw), standing: true };
      const own = createFollowCamera(level).follow(createWalk(level, player).view(), 0);
      const shot = openingShot(level, { who: 'mouse', at: to, facing: yaw }, own, comesOutOf(chest));
      for (let share = 0.1; share < 0.54; share += 0.04) {
        const { x, y, z } = shot(share);
        const at = climbOut(chest, to, share)!;
        // Her face as she stands or jumps.
        const [dx, dy, dz] = [at.x - x, at.y + metres(0.8) - y, at.z - z];
        const far = Math.hypot(dx, dy, dz);
        expect(level.cast!(x, y, z, dx / far, dy / far, dz / far, far - 0.05), `at ${share.toFixed(2)}`).toBeUndefined();
        expect(far, `at ${share.toFixed(2)}`).toBeGreaterThan(metres(1.2));
      }
      expect([shot(1).x, shot(1).y, shot(1).z]).toEqual([own.x, own.y, own.z].map((one) => expect.closeTo(one, 5)));
    }
  });
});

describe('what a mousehole is to a heist', () => {
  const spot = (x: number): HoleSpot => ({ room: 'study', x, y: 0, z: 0, out: [0, 1], isHome: false });
  const walls = (x: number) => ({ game: { name: 'walls', laid: { begins: { x, y: 0, z: 0.4, yaw: 0 } } } });
  const plan = { beats: [{}, walls(0), {}, walls(5)] } as unknown as Plan;
  it('is her way at the beat that goes in by it, still to come before that, and none after it or anywhere else', () => {
    expect([0, 1, 2].map((beat) => holeFor(plan, beat, spot(0)))).toEqual(['later', 'now', 'none']);
    expect([holeFor(plan, 2, spot(5)), holeFor(plan, 0, spot(9))]).toEqual(['later', 'none']);
  });
});
