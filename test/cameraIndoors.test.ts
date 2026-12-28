// The third-person camera on the stairs of a real castle, as playtesters met them: standing at each step's turn of its
// spiral stairs and looking every way, it is seldom at the eye or right behind the head, and never in the stone.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { createFollowCamera, freeShare } from '../src/player/followCamera';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import type { View } from '../src/player/walk';
import { spiralsOf, walkSpiral } from './helpers/spiralWalk';

describe('the camera on the spiral stairs of castle 102', () => {
  let [dressed, level] = [] as unknown as [DressedCastle, Level];
  const eyes: View[] = [];
  beforeAll(() => {
    dressed = dressCastle(planFor(settle({}, 102), 102).plan);
    level = createMeshLevel(castleSolids(dressed));
    const { plan, cells } = dressed.storeys;
    for (const { kind, bottom } of plan.stairs.filter((stair) => stair.kind === 'spiral').slice(0, 8)) {
      expect(kind).toBe('spiral');
      const [x, y] = cells.get(bottom.cell)!.centre;
      const base = (bottom.floor - 1) * 2;
      for (let k = 0; k < 8; k++) {
        const [px, pz] = [x + 0.65 * Math.cos((k * Math.PI) / 4), -(y + 0.65 * Math.sin((k * Math.PI) / 4))];
        const step = level.surfaceBelow(px, pz, base + 1.9, base - 0.1);
        if (step === undefined) continue;
        for (let turn = 0; turn < 8; turn++) eyes.push({ x: px, y: step + 0.8, z: pz, yaw: (turn * Math.PI) / 4, pitch: 0 });
      }
    }
  }, 60_000);

  it('has far more pictures with a view than the usual place behind the shoulder would give', () => {
    let [near, usuallyNear, atEye, steep] = [0, 0, 0, 0];
    for (const eye of eyes) {
      const seen = createFollowCamera(level).follow(eye, 0);
      // Nearer than 1.2 m (0.6) the head fills the picture, unless the camera has thinned it out (#201); or it is at the eye.
      if (seen.isFirstPerson || (seen.distance < 0.6 && (seen.body ?? 1) > 0.5)) near++;
      if (seen.isFirstPerson) atEye++;
      if (seen.pitch < -0.4364) steep++;
      if (1.432 * freeShare(level, [eye.x, eye.y - 0.025, eye.z], [Math.sin(eye.yaw) * 1.4 + Math.cos(eye.yaw) * 0.2, 0.225, Math.cos(eye.yaw) * 1.4 - Math.sin(eye.yaw) * 0.2]) < 0.6) usuallyNear++;
      if (!seen.isFirstPerson) expect(level.nearest(seen.x, seen.z, seen.y - 0.05, seen.y + 0.05, 0.05)).toBeUndefined();
    }
    console.log(`${eyes.length} looks about on spiral stairs: at the eye or right behind the head ${near} (at the eye ${atEye}), more than 25° down ${steep}, and by the usual line alone ${usuallyNear}`);
    expect(eyes.length).toBeGreaterThan(300);
    expect(near).toBeLessThan(usuallyNear / 3);
  });

  it('shows the next steps to whoever goes down, and the animal on them: in none of the pictures before', () => {
    const all = spiralsOf(dressed.storeys).slice(0, 8).flatMap((stair) => {
      const own = walkSpiral(level, stair, true, createFollowCamera(level));
      // Never in one bound.
      for (let k = 1; k < own.length; k++) expect(Math.abs(own[k].seen.pitch - own[k - 1].seen.pitch)).toBeLessThan(0.03);
      // The first quarter of a turn is what it learns the slope from.
      return own.slice(Math.ceil(own.length / 4));
    });
    const shown = all.filter(({ shows }) => shows >= 0.25).length / all.length;
    const drawn = all.filter(({ seen }) => (seen.body ?? 1) > 0.25).length / all.length;
    console.log(`${all.length} pictures down spiral stairs: some of the next steps in ${(shown * 100).toFixed(0)}% of them, the animal in ${(drawn * 100).toFixed(0)}%`);
    expect(all.length).toBeGreaterThan(500);
    expect(shown).toBeGreaterThan(0.85);
    expect(drawn).toBeGreaterThan(0.85);
    // Never so far down as to see nothing else.
    for (const { seen } of all) expect(seen.pitch).toBeGreaterThan(-0.63);
  });
});
