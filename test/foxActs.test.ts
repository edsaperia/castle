import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Doing } from '../src/player/foxActs';
import { createFoxModel } from '../src/player/foxModel';
import { createFoxMotion, type FoxPose } from '../src/player/foxMotion';
import { placePlayer, type Player } from '../src/player/movement';

// In grid units, 2 m each. The body is a cylinder 0.125 across its middle (0.25 m) and 0.875 tall (1.75 m). Climbing, it
// is pressed against the wall, so the wall is 0.125 from its middle; hanging, its head is 0.05 (0.1 m) under the ceiling.
const RADIUS = 0.125;
const HEAD = 0.875;
const HEAD_ROOM = 0.05;

const at = (x: number, y: number, z: number, standing = false): Player => ({ ...placePlayer(x, y, z), standing });
const WALL_AHEAD: Doing = { hold: { on: 'wall', out: [0, 1] } };
const CEILING: Doing = { hold: { on: 'ceiling' } };

/** Runs a motion along a path of places, one each 60th of a second, with what the paws do, and gives every pose. */
function run(motion: ReturnType<typeof createFoxMotion>, places: (i: number) => Player, frames: number, doing: (i: number) => Doing = () => ({})) {
  const poses: FoxPose[] = [];
  for (let i = 0; i < frames; i++) {
    motion.advance(places(i), 1 / 60, undefined, doing(i));
    poses.push(motion.pose());
  }
  return poses;
}

/** Every corner of the fox as drawn, in grid units, posed and placed. */
function corners(pose: FoxPose, x: number, y: number, z: number, facing: number): THREE.Vector3[] {
  const fox = createFoxModel();
  fox.place(x, y, z, facing);
  fox.apply(pose);
  fox.object.updateMatrixWorld(true);
  const found: THREE.Vector3[] = [];
  fox.object.traverse((one) => {
    if (!(one instanceof THREE.SkinnedMesh)) return;
    one.skeleton.update();
    const count = one.geometry.getAttribute('position').count;
    for (let i = 0; i < count; i++) found.push(one.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(one.matrixWorld));
  });
  fox.dispose();
  return found;
}
const biggestJump = (poses: FoxPose[], read: (pose: FoxPose) => number) =>
  Math.max(...poses.slice(1).map((pose, i) => Math.abs(read(pose) - read(poses[i]))));

describe('climbing a wall', () => {
  it('turns to face the wall, wherever it was facing', () => {
    const motion = createFoxMotion(Math.PI);
    // The wall is to the east: the way out of it is west, -x. Facing east is a yaw of -π/2.
    run(motion, (i) => at(0, i * 0.01, 0), 60, () => ({ hold: { on: 'wall', out: [-1, 0] } }));
    expect(Math.atan2(Math.sin(motion.facing + Math.PI / 2), Math.cos(motion.facing + Math.PI / 2))).toBeCloseTo(0, 2);
  });

  it('reaches up with each paw in turn as it climbs, and keeps still when it does not', () => {
    const motion = createFoxMotion(0);
    const climbing = run(motion, (i) => at(0, i * (0.35 / 60), 0), 120, () => WALL_AHEAD).slice(30);
    // 0.7 m/s (0.35 units) is a reach of each paw every 0.9 m: one each 1.3 s, so most of a cycle in the 1.5 s looked at.
    const lead = climbing.map(({ arms }) => arms[0].swing - arms[1].swing);
    expect(Math.max(...lead)).toBeGreaterThan(0.4);
    expect(Math.min(...lead)).toBeLessThan(-0.4);
    expect(Math.min(...climbing.map(({ arms }) => arms[0].swing))).toBeGreaterThan(2);
    const still = run(motion, () => at(0, 0.7, 0), 120, () => WALL_AHEAD).slice(60);
    expect(biggestJump(still, ({ arms }) => arms[0].swing)).toBeLessThan(0.01);
  });

  it('keeps every part of the fox out of the wall all the way up a reach of each paw', () => {
    const motion = createFoxMotion(0);
    for (let i = 0; i < 90; i++) motion.advance(at(0, i * (0.35 / 60), 0), 1 / 60, undefined, WALL_AHEAD);
    // The wall's face is at z = -0.125; facing -z, nothing may be further than a centimetre (0.005) beyond it.
    for (let i = 0; i < 80; i += 8) {
      for (let k = 0; k < 8; k++) motion.advance(at(0, (90 + i + k) * (0.35 / 60), 0), 1 / 60, undefined, WALL_AHEAD);
      const deepest = Math.min(...corners(motion.pose(), 0, 0, 0, motion.facing).map(({ z }) => z));
      expect(deepest).toBeGreaterThan(-RADIUS - 0.005);
    }
  });

  it('pulls up over the top in a crouch and a knee, and stands', () => {
    const motion = createFoxMotion(0);
    run(motion, (i) => at(0, 1 + i * 0.005, 0), 60, () => WALL_AHEAD);
    // Put on the top, 0.3 higher, standing: the ledge.
    const over = run(motion, () => at(0, 1.6, -0.3, true), 40);
    const middle = over[12];
    expect(middle.lean).toBeGreaterThan(0.3);
    expect(Math.max(middle.legs[0].bend, middle.legs[1].bend)).toBeGreaterThan(1);
    expect(over.at(-1)!.lean).toBeLessThan(0.15);
  });
});

describe('hanging from a ceiling', () => {
  it('has its paws up and its ears flat, and nothing in the ceiling, as it goes paw over paw', () => {
    const motion = createFoxMotion(0);
    const feet = 1;
    const ceiling = feet + HEAD + HEAD_ROOM;
    const poses = run(motion, (i) => at(0, feet, -i * (0.3 / 60)), 120, () => CEILING);
    const late = poses.slice(40);
    expect(Math.min(...late.map(({ arms }) => arms[0].swing))).toBeGreaterThan(2.5);
    expect(late[0].ears[0].back).toBeGreaterThan(0.9);
    // Paw over paw: the arms take turns ahead.
    const lead = late.map(({ arms }) => arms[0].swing - arms[1].swing);
    expect(Math.max(...lead)).toBeGreaterThan(0.3);
    for (const pose of late.filter((_, i) => i % 10 === 0)) {
      const highest = Math.max(...corners(pose, 0, feet, 0, motion.facing).map(({ y }) => y));
      expect(highest).toBeLessThan(ceiling + 0.005);
      // And the paws are up at it: within 5 cm.
      expect(highest).toBeGreaterThan(ceiling - 0.025);
    }
  });
});

describe('on the rope', () => {
  it('reaches up the rope, and leans along it when it swings', () => {
    const motion = createFoxMotion(0);
    const straight = run(motion, () => at(0, 1, 0), 60, () => ({ hold: { on: 'rope', up: [0, 1, 0], isPulled: false } })).at(-1)!;
    expect(straight.arms[0].swing).toBeGreaterThan(2.8);
    expect(Math.abs(straight.lean)).toBeLessThan(0.02);
    // The hold ahead and up, at 45°: the body leans forward towards it.
    const swung = run(motion, () => at(0, 1, 0), 60, () => ({ hold: { on: 'rope', up: [0, Math.SQRT1_2, -Math.SQRT1_2], isPulled: false } })).at(-1)!;
    expect(swung.lean).toBeGreaterThan(0.5);
    // Legs bent round the rope while hanging, trailing while pulled in.
    expect(straight.legs[0].bend).toBeGreaterThan(1);
    const pulled = run(motion, () => at(0, 1, 0), 60, () => ({ hold: { on: 'rope', up: [0, 1, 0], isPulled: true } })).at(-1)!;
    expect(pulled.legs[0].bend).toBeLessThan(0.7);
  });
});

describe('aiming, carrying and throwing', () => {
  it('raises the crossbow from its back to its shoulder, turned to what it aims at', () => {
    const motion = createFoxMotion(0);
    const before = run(motion, () => at(0, 0, 0, true), 30).at(-1)!;
    expect(before.bow).toBe(0);
    const aiming = run(motion, () => at(0, 0, 0, true), 60, () => ({ aim: { yaw: 1, pitch: 0.3 } })).at(-1)!;
    expect(aiming.bow).toBeCloseTo(1, 2);
    expect(aiming.bowPitch).toBeCloseTo(0.3, 2);
    expect(motion.facing).toBeCloseTo(1, 2);
    // Both paws up before it.
    expect(aiming.arms[0].swing).toBeGreaterThan(1.3);
    expect(aiming.arms[1].swing).toBeGreaterThan(1.3);
  });

  it('kicks when the bolt is loosed', () => {
    const motion = createFoxMotion(0);
    run(motion, () => at(0, 0, 0, true), 60, () => ({ aim: { yaw: 0, pitch: 0 } }));
    const steady = motion.pose().bowPitch;
    const kicked = run(motion, () => at(0, 0, 0, true), 3, (i) => ({ aim: { yaw: 0, pitch: 0 }, shot: i === 0 })).at(-1)!;
    expect(kicked.bowPitch).toBeGreaterThan(steady + 0.05);
  });

  it('carries in front with both paws, and throws with the right', () => {
    const motion = createFoxMotion(0);
    const carrying = run(motion, () => at(0, 0, 0, true), 60, () => ({ isCarrying: true })).at(-1)!;
    expect(carrying.arms[0].bend).toBeGreaterThan(0.8);
    expect(carrying.arms[0].swing).toBeGreaterThan(0.6);
    const throwing = run(motion, () => at(0, 0, 0, true), 30, (i) => ({ threw: i === 0 }));
    // Back first, then over and forward.
    const swings = throwing.map(({ arms }) => arms[1].swing);
    const back = swings.indexOf(Math.min(...swings));
    const forward = swings.indexOf(Math.max(...swings));
    expect(swings[back]).toBeLessThan(-0.4);
    expect(swings[forward]).toBeGreaterThan(1);
    expect(back).toBeLessThan(forward);
  });
});

describe('jumping', () => {
  it('tucks its legs going up, throws its arms out coming down, and lands in a crouch', () => {
    const motion = createFoxMotion(0);
    run(motion, () => at(0, 0, 0, true), 30);
    // 0.64 s in the air: up at 1.566 units a second, falling under 4.905.
    const flight = run(motion, (i) => {
      const t = (i + 1) / 60;
      const y = 1.566 * t - 4.905 * t * t / 2;
      return { ...at(0, Math.max(0, y), 0, y <= 0), vy: y <= 0 ? 0 : 1.566 - 4.905 * t };
    }, 60);
    const up = flight[12];
    expect(up.legs[0].bend).toBeGreaterThan(1);
    const down = flight[36];
    expect(down.arms[0].spread).toBeGreaterThan(0.5);
    const landing = flight.slice(39, 55);
    expect(Math.min(...landing.map(({ bob }) => bob))).toBeLessThan(-0.01);
  });
});

describe('the blends', () => {
  it('take a hold, and let it go, smoothly: no joint jumps more than 0.25 in a picture', () => {
    const motion = createFoxMotion(0);
    const poses = run(motion, (i) => at(0, i < 30 ? 0 : 0.2 + i * 0.004, 0, i < 30), 150, (i) => (i < 30 ? {} : i < 100 ? WALL_AHEAD : CEILING));
    for (const read of [(p: FoxPose) => p.arms[0].swing, (p: FoxPose) => p.arms[1].swing, (p: FoxPose) => p.legs[0].bend, (p: FoxPose) => p.lean, (p: FoxPose) => p.head.pitch]) {
      expect(biggestJump(poses, read)).toBeLessThan(0.25);
    }
  });
});
