import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { animalNamed, CREW } from '../src/crew/crew';
import { createFigure } from '../src/crew/figure';
import { createMotion } from '../src/crew/motion';
import { NOTHING_ASKED } from '../src/minigames/frame';
import type { CrewName } from '../src/heist/ask';
import { carryKeys } from '../src/heist/carriedKeys';
import { givingKey, GIVES, standsBefore } from '../src/heist/keyScene';
import type { KeyInPlay } from '../src/heist/live';
import type { LinkKey } from '../src/heist/plan';
import { placePlayer } from '../src/player/movement';
import { metres } from '../src/scale';

const FLOOR = { surfaceBelow: () => 0, nearest: () => undefined };
const TICK = 1 / 60;
const names = CREW.map(({ name }) => name as CrewName);
const pairs = names.flatMap((holder) => names.filter((next) => next !== holder).map((next) => [holder, next] as const));
const keyFor = (...who: CrewName[]): KeyInPlay => ({ key: { at: { x: 0, y: 0.6, z: 0 }, facing: [0, 1], room: 'r', door: 0, hands: who.map((one) => ({ who: one, beat: 0 })) } as unknown as LinkKey, handed: 1 });

for (const { name, model } of CREW) {
  const file = readFileSync(new URL(`../src/crew/storybook/${name}.glb`, import.meta.url));
  model!.give(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
}

/** The scene with the first of them played, from 2 m off, and the other where they were left. */
function begin(holder: CrewName, next: CrewName, isHolderPlayed = true) {
  const one = keyFor(holder, next);
  const [who, other] = isHolderPlayed ? [holder, next] : [next, holder];
  const at = { x: 3, y: 0, z: 1, yaw: 0.4 };
  const from = { x: 3.8, y: 0, z: 1.5, yaw: 2 };
  const stands = standsBefore(FLOOR, at, from)!;
  return { one, at, stands, playing: givingKey(one, {}, from, stands, who, { who: other, at }, () => { one.handed++; }) };
}

describe('a key given from one paw to another', () => {
  it('has them before each other, 98 cm apart, on the side that the one played comes from', () => {
    const { at, stands } = begin('bat', 'mouse');
    expect(Math.hypot(stands.x - at.x, stands.z - at.z)).toBeCloseTo(metres(0.98), 5);
    expect(stands.x).toBeGreaterThan(at.x);
    // Facing the other.
    expect(stands.x - Math.sin(stands.yaw) * metres(0.98)).toBeCloseTo(at.x, 5);
    expect(stands.z - Math.cos(stands.yaw) * metres(0.98)).toBeCloseTo(at.z, 5);
  });

  it('is somewhere with floor and room, or nowhere', () => {
    const [at, from] = [{ x: 0, y: 0, z: 0 }, { x: 1, z: 0 }];
    // A wall on that side, and then a drop all round.
    const stands = standsBefore({ ...FLOOR, nearest: (x) => (x > 0.3 ? { distance: 0, nx: -1, nz: 0 } as never : undefined) }, at, from)!;
    expect(stands.x).toBeLessThanOrEqual(0.3);
    expect(standsBefore({ ...FLOOR, surfaceBelow: () => undefined }, at, from)).toBeUndefined();
  });

  it('goes to the next as their paws meet, is in their paws, and then at their belt', () => {
    const { one, playing } = begin('bat', 'mouse');
    expect(one.inPaws).toBe(true);
    let given = Infinity;
    for (let time = 0; !playing.result && time < 10; time += TICK) {
      playing.tick(TICK, NOTHING_ASKED);
      if (one.handed === 2) given = Math.min(given, playing.seconds);
      if (one.handed === 2 && playing.seconds < GIVES.belt) expect(one.inPaws).toBe(true);
    }
    expect(given).toBeCloseTo(GIVES.meet, 1);
    expect(one).toMatchObject({ handed: 2, inPaws: false });
    expect(playing.seconds).toBeLessThan(3);
  });

  it('is given however the scene ends, and once', () => {
    const { one, playing } = begin('fox', 'dachshund');
    playing.dispose();
    playing.dispose();
    expect(one).toMatchObject({ handed: 2, inPaws: false });
  });

  it.each(pairs)('from the %s to the %s: both have their paws where it is as it goes over', (holder, next) => {
    const { one, playing } = begin(holder, next, false);
    const cast = [{ name: next, isPlayed: true }, { name: holder, isPlayed: false }].map(({ name, isPlayed }) => {
      const animal = animalNamed(name);
      return { isPlayed, figure: createFigure(animal), motion: createMotion(0, () => animal.habits) };
    });
    while (one.handed === 1) {
      playing.tick(TICK, NOTHING_ASKED);
      for (const { isPlayed, figure, motion } of cast) {
        const { x, y, z, yaw } = isPlayed ? playing.body : playing.friends![0].at;
        motion.advance({ ...placePlayer(x, y, z, yaw), standing: true }, TICK, yaw, isPlayed ? playing.body.doing : playing.friends![0].doing);
        figure.place(x, y, z, yaw);
        figure.apply(motion.pose());
      }
    }
    const [a, b] = cast.map(({ figure }) => new THREE.Vector3().copy(figure.pawsAt() as THREE.Vector3));
    expect(a.distanceTo(b), `${(a.distanceTo(b) * 200).toFixed(0)} cm`).toBeLessThan(metres(0.1));
  });
});

describe('a key that somebody has', () => {
  it('is drawn in their paws or at their belt, and not at all while they are not seen', () => {
    const one = keyFor('bat', 'mouse');
    const holder = { paws: () => ({ x: 1, y: 2, z: 3 }), belt: () => ({ x: 4, y: 5, z: 6 }), yaw: 1 };
    const held = [{ one, who: 'bat' as const }];
    carryKeys([one], held, (who) => (who === 'bat' ? holder : undefined));
    expect(one.carried).toEqual({ x: 4, y: 5, z: 6, turn: 1, size: 0.8 });
    one.inPaws = true;
    carryKeys([one], held, () => holder);
    expect(one.carried).toMatchObject({ x: 1, y: 2, z: 3 });
    carryKeys([one], held, () => undefined);
    expect(one.carried).toBeUndefined();
    carryKeys([one], [], () => holder);
    expect(one.carried).toBeUndefined();
  });

  it.each(names)('hangs clear of the %s: out at the right hip, and off the floor', (name) => {
    const animal = animalNamed(name);
    const [figure, motion] = [createFigure(animal), createMotion(0, () => animal.habits)];
    for (let i = 0; i < 60; i++) motion.advance({ ...placePlayer(0, 0, 0), standing: true }, TICK, 0);
    figure.place(0, 0, 0, 0);
    figure.apply(motion.pose());
    const { x, y } = figure.beltAt();
    expect(x).toBeGreaterThan(metres(0.08));
    expect(y).toBeGreaterThan(metres(0.3));
  });
});
