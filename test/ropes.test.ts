// The ropes left in a castle (src/ropes/), and those who climb them. In grid units (2 m each); up is y.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createComers } from '../src/minigames/roofs/comers';
import { createMeshLevel } from '../src/player/meshLevel';
import { goOnRope, onRope, UP } from '../src/ropes/climbing';
import { alongRope, ropeAcross } from '../src/ropes/stringing';
import { createRopes, lieOf, ropeAt, type RopeEnd } from '../src/ropes/ropes';
import { metres } from '../src/scale';

const at = (x: number, y: number, z: number) => ({ x, y, z });
const end = (x: number, y: number, z: number, by: RopeEnd['by'] = 'hook'): RopeEnd => ({ at: at(x, y, z), by });
/** Down a wall 8 high whose face is at z = -1, over a battlement 0.5 high. */
const hung = { ends: [end(0, 0, -1.3, 'nothing'), end(0, 8.5, -1)] as const, stands: { foot: at(0, 0, -1.3), top: at(0, 8, -0.3) } };

describe('a rope left in the castle', () => {
  it('has its higher end first, stays until it is taken or the castle begins anew, and tells of each change', () => {
    const ropes = createRopes();
    const [one, two] = [ropes.leave(hung), ropes.leave({ ends: [end(0, 4, 0), end(5, 4, 0)] })];
    expect(one.ends.map(({ at: { y } }) => y)).toEqual([8.5, 0]);
    expect(ropes.all.map(({ id }) => id)).toEqual([one.id, two.id]);
    const { version } = ropes;
    ropes.take(99);
    expect(ropes.version).toBe(version);
    ropes.take(one.id);
    expect([ropes.all.length, ropes.version]).toEqual([1, version + 1]);
    ropes.clear();
    expect([ropes.all.length, ropes.version]).toEqual([0, version + 2]);
  });

  it('is good for what it lies like', () => {
    expect(lieOf(hung)).toBe('hangs');
    expect(lieOf({ ends: [end(0, 4.3, 0), end(5, 4, 0)] })).toBe('level');
    expect(lieOf({ ends: [end(0, 7, 0), end(5, 4, 0)] })).toBe('slopes');
    // Longer than Bat's longest, 16 m, nobody walks it, however gently it falls: it is for riding down. Grid units here:
    // 8 across is 16 m and walked; 8.5 is 17 m and ridden, though it falls only 0.1 over it.
    expect(lieOf({ ends: [end(0, 4.1, 0), end(8, 4, 0)] })).toBe('level');
    expect(lieOf({ ends: [end(0, 4.1, 0), end(8.5, 4, 0)] })).toBe('slopes');
  });

  it('is got on where one stands at an end of it, the nearest first, and only where it hangs', () => {
    const ropes = createRopes();
    const near = ropes.leave({ ...hung, stands: { ...hung.stands, foot: at(0.4, 0, -1.3) } });
    ropes.leave(hung);
    ropes.leave({ ends: [end(0, 1, 0), end(0.5, 1, -1.3)], stands: { ...hung.stands, foot: at(0.5, 0, -1.3) } });
    expect(ropeAt(ropes, at(0.5, 0, -1.3), 'foot', 0.55, 0.2)).toBe(near);
    expect(ropeAt(ropes, at(0.5, 3, -1.3), 'foot', 0.55, 0.2)).toBeUndefined();
    expect(ropeAt(ropes, at(2, 0, -1.3), 'foot', 0.55, 0.2)).toBeUndefined();
    expect(ropeAt(ropes, at(0, 8, 0), 'top', 0.55, 0.2)?.stands?.top).toEqual(hung.stands.top);
  });

  it('is climbed up the wall, over the edge and on to the top, and down again to the foot', () => {
    const rope = createRopes().leave(hung);
    let on = onRope(rope, 0);
    expect([on.at, on.isHanging, on.out]).toEqual([hung.stands.foot, true, at(0, 0, -1)]);
    const go = (up: number) => { for (let i = 0; i < 6000; i++) { const was = on; const { at: now, on: next, stands } = goOnRope(on, 'fox', up, 1 / 60); expect(Math.hypot(now.x - was.at.x, now.y - was.at.y, now.z - was.at.z)).toBeLessThan(0.1); if (!next) return { now, stands }; if (next.isHanging) expect(now.z).toBeCloseTo(-1.3, 6); else expect(now.y).toBeGreaterThan(7.7); on = next; } return undefined; };
    for (const [up, stands] of [[1, 'top'], [-1, 'foot']] as const) {
      const done = go(up);
      expect(done?.stands).toBe(stands);
      for (const axis of ['x', 'y', 'z'] as const) expect(done!.now[axis]).toBeCloseTo(hung.stands[stands][axis], 9);
    }
    expect(goOnRope(onRope(rope, 1), 'fox', 0, 1).on!.along).toBe(1);
  });

  it('is climbed by Fox, Mouse and Dog, one after another, each at their own pace, and none stands in another', () => {
    const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const level = createMeshLevel([box(-20, -0.5, -20, 20, 0, 20), box(-3, 0, -1, 3, 8, 6)]);
    const ropes = createRopes();
    const comers = createComers(level, ropes);
    ropes.leave({ ends: [end(0, 8.5, -1), end(0, 8.5, -9)], stands: hung.stands });
    expect(comers.next).toBeUndefined();
    ropes.leave(hung);
    const took: number[] = [];
    for (const called of ['Old fox', 'The mouse', 'The dog']) {
      expect(comers.next).toBe(called);
      comers.call();
      expect(comers.next).toBeUndefined();
      let ticks = 0;
      while (comers.friends.at(-1)!.at.y < 8 - 1e-9 || comers.friends.at(-1)!.doing.hold) { comers.tick(1 / 60); if (++ticks > 3000) break; }
      took.push(ticks / 60);
      for (let i = 0; i < 240; i++) comers.tick(1 / 60);
    }
    expect(comers.next).toBeUndefined();
    expect(took[1]).toBeLessThan(took[0]);
    expect(took[0]).toBeLessThan(took[2]);
    expect(UP.dachshund).toBeLessThan(UP.fox);
    const places = comers.friends.map(({ at: own }) => own);
    for (const [i, a] of places.entries()) {
      expect(a.y).toBeCloseTo(8, 5);
      for (const b of places.slice(0, i)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(metres(0.6));
    }
  });
});

describe('a rope pulled tight across a drop', () => {
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const between = (high: number, ...more: THREE.BufferGeometry[]) => createMeshLevel([box(-20, -0.5, -20, 20, 0, 20), box(-3, 0, -1, 3, 8, 3), box(-3, 0, -9, 3, high, -6), ...more]);
  const [stand, near, way] = [at(0, 8, -0.5), at(0, 8.04, -0.9), at(0, 0, -1)];

  it('is level between two of a height, and slopes to a lower one, and tells whoever goes along it where they come to', () => {
    const level = between(8);
    const rope = ropeAcross(level, stand, near, way)!;
    expect(lieOf(rope)).toBe('level');
    const along = alongRope(level, rope, stand)!;
    expect([along.from.z, along.lands.y]).toEqual([-0.9, 8]);
    expect(along.to.z).toBeLessThan(-6);
    expect(along.lands.z).toBeLessThan(along.to.z);
    expect(along.drop).toBeCloseTo(8, 0);
    // And the other way.
    const back = alongRope(level, rope, along.lands)!;
    expect([back.from, back.lands]).toEqual([along.to, stand]);
    expect(lieOf(ropeAcross(between(6), stand, near, way)!)).toBe('slopes');
    expect(alongRope(level, hung, hung.stands.foot)).toBeUndefined();
  });

  it('is not strung to where nobody could stand after it', () => {
    const wall = createMeshLevel([box(-20, -0.5, -20, 20, 0, 20), box(-3, 0, -1, 3, 8, 3), box(-3, 0, -6.16, 3, 8, -6)]);
    expect(ropeAcross(wall, stand, near, way)).toBeUndefined();
  });

  it('is not strung to what is too high or too low, through a wall, or a step over a floor', () => {
    expect(ropeAcross(between(12), stand, near, way)).toBeUndefined();
    expect(ropeAcross(between(2), stand, near, way)).toBeUndefined();
    expect(ropeAcross(between(8, box(0.2, 0, -4, 1, 9, -3.5)), stand, near, way)).toBeUndefined();
    expect(ropeAcross(between(8, box(-3, 0, -6, 3, 7, -1)), stand, near, way)).toBeUndefined();
  });
});
