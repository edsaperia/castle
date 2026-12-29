// Whoever comes down between things that stand closer than their body is thick can walk out again (movement.ts).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer, STAND_STILL, tick, type Player } from '../src/player/movement';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const floor = box(-5, -0.1, -5, 5, 0, 5);
/** A globe, a dresser and a chest, say: 40 cm between the two at the sides, for a body half a metre thick, and one behind. */
const pieces = [box(0.1, 0, -0.4, 0.5, 0.9, 0.2), box(-0.5, 0, -0.4, -0.1, 0.9, 0.2), box(-0.5, 0, -0.6, 0.5, 0.9, -0.15)];
const push = (level: ReturnType<typeof createMeshLevel>, from: Player, yaw: number, seconds: number) => {
  let player: Player = { ...from, yaw };
  for (let k = 0; k < seconds * 60; k++) player = tick(level, player, { ...STAND_STILL, forward: 1 });
  return player;
};

describe('a body among furniture', () => {
  const wedged = { ...placePlayer(0, 0.1, 0), standing: true };

  it('gets out from where it does not fit, whichever way it pushes but for right into the piece behind', () => {
    const level = createMeshLevel([floor, ...pieces]);
    // 0 is along -z, where the piece behind is; the way out is along +z.
    for (const yaw of [Math.PI, Math.PI / 2, -Math.PI / 2, 2.2]) {
      const { x, z } = push(level, wedged, yaw, 2);
      expect(Math.max(z, Math.abs(x)), `${yaw}`).toBeGreaterThan(0.3);
    }
  });

  it('stays put while nobody pushes, and goes through no wall to get out', () => {
    const level = createMeshLevel([floor, ...pieces]);
    let still: Player = wedged;
    for (let k = 0; k < 60; k++) still = tick(level, still, STAND_STILL);
    expect([still.x, still.z]).toEqual([0, 0]);
    // The way out walled up, by a wall thinner than a step: there is floor beyond it, and no way there.
    const shut = createMeshLevel([floor, ...pieces, box(-0.5, 0, 0.2, 0.5, 2, 0.21)]);
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) expect(push(shut, wedged, yaw, 2).z).toBeLessThan(0.2);
  });

  it('looks for a way out a little at a time, for as long as there is none: a phone has 60 of these a second', () => {
    const level = createMeshLevel([floor, ...pieces, box(-0.5, 0, 0.2, 0.5, 2, 0.21)]);
    let asked = 0;
    const counted = { ...level, nearest: (...at: Parameters<typeof level.nearest>) => { asked++; return level.nearest(...at); } };
    let player: Player = { ...wedged, yaw: 1 };
    let most = 0;
    for (let k = 0; k < 120; k++) {
      asked = 0;
      player = tick(counted, player, { ...STAND_STILL, forward: 1 });
      most = Math.max(most, asked);
    }
    expect(player.wedged).toBeDefined();
    // All ways at once were some 640.
    expect(most).toBeLessThan(80);
  });
});
