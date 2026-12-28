import { describe, expect, it } from 'vitest';
import { createStickAfresh } from '../src/minigames/walkedIn';
import { SHOT, WIDEST } from '../src/minigames/shot/measures';
import { startShot } from '../src/minigames/shot/shot';
import type { Range } from '../src/minigames/shot/place';
import { createMeshLevel } from '../src/player/meshLevel';
import * as THREE from 'three';

const [NONE, AHEAD] = [{ right: 0, up: 0 }, { right: 0, up: 1 }];

describe('the stick of one who walks into a minigame that aims', () => {
  it('does nothing while it is pushed as it was, and all that it should once it has been let go', () => {
    const stick = createStickAfresh();
    for (let k = 0; k < 100; k++) expect(stick({ right: 0.2 * Math.sin(k), up: 1 })).toEqual(NONE);
    stick(NONE);
    expect(stick(AHEAD)).toEqual(AHEAD);
  });

  it('is heard at once if it was at rest, or is pushed clearly another way', () => {
    const rested = createStickAfresh();
    rested(NONE);
    expect(rested(AHEAD)).toEqual(AHEAD);
    const turned = createStickAfresh();
    expect(turned(AHEAD)).toEqual(NONE);
    expect(turned({ right: 1, up: 0.2 })).toEqual({ right: 1, up: 0.2 });
  });

  it('leaves the bow level, which the same push would tilt up to the ceiling', () => {
    const level = createMeshLevel([new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2)]);
    const range: Range = { round: 2, seed: 1, feet: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0.06, room: '', marks: [{ kind: 'bell', hook: { x: 0, y: 1.5, z: -4 }, chain: 0.1, out: { x: 0, y: 0, z: 1 }, swing: 0, phase: 0 }] };
    const after = (stick: (push: typeof AHEAD) => typeof AHEAD) => {
      const run = startShot(range, level);
      for (let k = 0; k < 120; k++) run.tick(1 / 60, { ...stick(AHEAD), press: false, isHeld: false });
      return run.pitch;
    };
    expect(after((push) => push)).toBeGreaterThan(WIDEST.up - 2 * SHOT[2].sway);
    expect(after(createStickAfresh())).toBeLessThan(0.06 + 2 * SHOT[2].sway);
  });
});
