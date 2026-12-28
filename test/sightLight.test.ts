// Where a guard's sight ends, drawn as his lantern's light on the floor (#188, #230): it ends just where his sight does, in a
// bright rim, is stopped by stone, and is brighter as he notices. In grid units (2 m each); the floor is at 0.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { GuardBody } from '../src/guards/guards';
import { noticedBy, sightShapeOf } from '../src/guards/sightShape';
import { createMeshLevel } from '../src/player/meshLevel';
import { createLanternLight } from '../src/minigames/evade/lanternLight';
import type { MinigameStage } from '../src/minigames/stage';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const floor = box(-10, -0.1, -10, 10, 0, 10);
/** A guard at the middle, looking along -z (yaw 0), as calm as can be unless told otherwise. */
const guard = (more: Partial<GuardBody> = {}) => ({ x: 0, y: 0, z: 0, yaw: 0, head: 0, state: 'patrolling', awareness: 0, down: 0, ...more }) as unknown as GuardBody;

/** Draws one guard's light with a reach of 3 and a half-angle of 0.6, and gives what lies on his middle ray: how far out, and how bright. */
function middleRay(geometries: THREE.BufferGeometry[], body: GuardBody) {
  const group = new THREE.Group();
  const light = createLanternLight({ group } as unknown as MinigameStage, createMeshLevel(geometries), 1, 0.5);
  light.draw({ guards: [body], time: 0, cones: [{ reach: 3, halfAngle: 0.6 }] }, 1 / 60);
  const geometry = (group.children[0] as THREE.Mesh).geometry;
  const [position, colour] = [geometry.getAttribute('position'), geometry.getAttribute('color')];
  const ray: { out: number; bright: number }[] = [];
  for (let k = 0; k < position.count; k++) {
    if (Math.abs(position.getX(k)) > 1e-6) continue;
    ray.push({ out: -position.getZ(k), bright: colour.getX(k) + colour.getY(k) + colour.getZ(k) });
  }
  light.dispose();
  return ray.sort((a, b) => a.out - b.out);
}

describe('how far a guard has noticed whoever plays', () => {
  it('is nothing calm, up to a half on his first glimpses, from a half searching, and all of it giving chase', () => {
    expect(noticedBy({ state: 'patrolling', awareness: 0 })).toBe(0);
    // 0.5 × 3 × 0.1
    expect(noticedBy({ state: 'patrolling', awareness: 0.1 })).toBeCloseTo(0.15, 9);
    expect(noticedBy({ state: 'patrolling', awareness: 0.9 })).toBe(0.5);
    // 0.5 + 0.5 × 1.4 × 0.5
    expect(noticedBy({ state: 'searching', awareness: 1 })).toBeCloseTo(0.85, 9);
    expect(noticedBy({ state: 'chasing', awareness: 0.2 })).toBe(1);
    expect(sightShapeOf(guard({ yaw: 1, head: 0.25 }), { reach: 3, halfAngle: 0.6 })).toMatchObject({ yaw: 1.25, reach: 3, halfAngle: 0.6, noticed: 0 });
  });
});

describe("a guard's lantern light on the floor", () => {
  it('ends just where his sight does, 3 out, brighter there than through the middle, and is dark a little past it', () => {
    const ray = middleRay([floor], guard());
    const end = ray.find(({ out }) => Math.abs(out - 3) < 1e-4)!;
    const middle = ray.find(({ out }) => Math.abs(out - 1.5) < 1e-4)!;
    expect(end.bright).toBeGreaterThan(middle.bright * 1.5);
    expect(ray.filter(({ out }) => out > 3 + 1e-4).every(({ bright }) => bright === 0)).toBe(true);
    expect(ray.filter(({ out }) => out > 3 + 1e-4).length).toBeGreaterThan(0);
  });

  it('stops at a wall 2 out, still lit at its foot', () => {
    const ray = middleRay([floor, box(-3, 0, -2.2, 3, 2, -2)], guard());
    expect(Math.max(...ray.map(({ out }) => out))).toBeCloseTo(2, 3);
    expect(ray.filter(({ out }) => out > 1.99).every(({ bright }) => bright > 0)).toBe(true);
  });

  it('is brighter from one who gives chase than from one who is calm', () => {
    const [calm, chasing] = [guard(), guard({ state: 'chasing', awareness: 1 })].map((body) => middleRay([floor], body).find(({ out }) => Math.abs(out - 1.5) < 1e-4)!.bright);
    // 1.6 times as bright, in red (1.3 + 0.2 + 0.08) where calm is warm (1 + 0.6 + 0.22).
    expect(chasing / calm).toBeCloseTo((1.6 * 1.58) / 1.82, 6);
  });

  it('draws in as he comes into the dark, in length and in width, and grows again, close behind what he sees', () => {
    const group = new THREE.Group();
    const light = createLanternLight({ group } as unknown as MinigameStage, createMeshLevel([floor]), 1, 0.5);
    const drawn = () => {
      const position = (group.children[0] as THREE.Mesh).geometry.getAttribute('position');
      let [reach, halfAngle] = [0, 0];
      for (let k = 0; k < position.count; k++) {
        const [x, z] = [position.getX(k), -position.getZ(k)];
        reach = Math.max(reach, Math.hypot(x, z) / 1.015);
        if (Math.hypot(x, z) > 0.1) halfAngle = Math.max(halfAngle, Math.abs(Math.atan2(x, z)));
      }
      return { reach, halfAngle };
    };
    const show = (cone: { reach: number; halfAngle: number }, seconds: number) => {
      for (let t = 0; t < seconds; t += 1 / 60) light.draw({ guards: [guard()], time: 0, cones: [cone] }, 1 / 60);
      return drawn();
    };
    const [lit, dark] = [{ reach: 3, halfAngle: 0.6 }, { reach: 1.2, halfAngle: 0.4 }];
    expect(show(lit, 0.01).reach).toBeCloseTo(3, 3);
    const soon = show(dark, 0.1);
    expect(soon.reach).toBeLessThan(2.4);
    expect(soon.reach).toBeGreaterThan(1.3);
    const now = show(dark, 1);
    expect(now.reach).toBeCloseTo(1.2, 2);
    expect(now.halfAngle).toBeCloseTo(0.4, 2);
    expect(show(lit, 1).halfAngle).toBeCloseTo(0.6, 2);
    light.dispose();
  });

  it('on a landing lies on the steps that he sees under it, and never hangs in the air past the edge', () => {
    // The landing ends 1 before him. Steps 0.5 further down begin 0.4 past its edge and end 1.4 past it; then nothing at all.
    const landing = box(-10, -0.1, -1, 10, 0, 10);
    const steps = box(-10, -0.6, -2.4, 10, -0.5, -1.4);
    // The stone is asked for to the nearest 5 cm, so its edges are told to within half of that.
    const drawn = (isOnStair: boolean, under = steps) => {
      const group = new THREE.Group();
      const light = createLanternLight({ group } as unknown as MinigameStage, createMeshLevel([landing, under]), 1, 0.5, isOnStair);
      light.draw({ guards: [guard()], time: 0, cones: [{ reach: 3, halfAngle: 0.6 }] }, 1 / 60);
      const { geometry } = group.children[0] as THREE.Mesh;
      const [position, index] = [geometry.getAttribute('position'), geometry.getIndex()!];
      const { count } = geometry.drawRange;
      return Array.from({ length: Math.min(index.count, count) / 3 }, (_, i) => [0, 1, 2].map((k) => { const at = index.getX(i * 3 + k); return { y: position.getY(at), out: -position.getZ(at) }; }));
    };
    const all = drawn(true).flat();
    expect(all.length).toBeGreaterThan(0);
    for (const { y, out } of all) {
      if (out <= 1.001) expect(y).toBeCloseTo(0.0175, 3);
      else expect([out > 1.385, out < 2.415, Math.abs(y + 0.4825) < 0.001]).toEqual([true, true, true]);
    }
    expect(all.some(({ y }) => y < 0)).toBe(true);
    // A floor 2 further down, close under the edge, is hidden from him by it.
    expect(drawn(true, box(-10, -2.1, -1.6, 10, -2, -1)).flat().every(({ y }) => y > 0)).toBe(true);
    // In a room it is as it was, all the way.
    expect(Math.max(...drawn(false).flat().map(({ out }) => out))).toBeGreaterThan(2.9);
  });
});
