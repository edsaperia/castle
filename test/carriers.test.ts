// A floor that carries whoever stands on it (docs/MACHINES.md): the lift's, the sack hoist's and the waiter's.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { aboutOf, heightOf, withCarriers, type Carrier } from '../src/castle/carriers';
import { createRide, PATIENCE } from '../src/machines/ride';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer, STAND_STILL, tick, type Player, type Wish } from '../src/player/movement';

const TICK = 1 / 60;
const WALK: Wish = { right: 0, forward: 1, fast: false };
/** A floor, and 8 m over it a deck that one steps on to from the lift's side towards +x. In at the foot from -x. */
const shaft = () => {
  const solid = createMeshLevel([
    new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2),
    new THREE.BoxGeometry(3, 0.1, 1.7).translate(0.8 + 1.5, 4 - 0.05, 0),
  ]);
  const carrier: Carrier = { at: { x: 0, y: 0.05, z: 0 }, rises: 3.95, half: 0.75, along: [1, 0], doors: [{ side: 0, end: 1 }, { side: 2, end: 0 }], ride: createRide(6) };
  return { carrier, level: withCarriers(solid, [carrier]) };
};
/** Goes on for so long, the floor and the player each picture as the page does, `every` ticks to a picture. */
function goOn({ carrier, level }: { carrier: Carrier; level: Level }, start: Player, seconds: number, wish = STAND_STILL, every = 1, see: (player: Player) => void = () => undefined): Player {
  let player = start;
  for (let t = 0; t < seconds * 60; t += every) {
    carrier.ride.tick(TICK * every, aboutOf(carrier, player));
    for (let k = 0; k < every; k++) player = tick(level, player, wish);
    see(player);
  }
  return player;
}
/** Facing +x. */
const RIGHT = -Math.PI / 2;

describe('a floor that carries', () => {
  it.each([[1, '60'], [15, '4']])('takes whoever walks on to it up, always on their feet, and lets them off at the top: %i ticks to a picture, %s in a second', (every) => {
    const world = shaft();
    let player = goOn(world, placePlayer(-2, 0, 0, RIGHT), 2.6, WALK, 1);
    expect(Math.abs(player.x)).toBeLessThan(0.75);
    let lowest = Infinity;
    player = goOn(world, player, 12, STAND_STILL, every, (now) => { lowest = Math.min(lowest, now.y - heightOf(world.carrier)); expect(now.standing).toBe(true); });
    // Never more than a picture's rise behind it: 0.66 units in a second.
    expect(lowest).toBeGreaterThan(-0.2);
    expect(world.carrier.ride.moved).toBe(1);
    expect(player.y).toBeCloseTo(4, 3);
    player = goOn(world, player, 3, WALK);
    expect(player.x).toBeGreaterThan(1.5);
    expect(player.y).toBeCloseTo(4, 3);
  });

  it('takes them down again, once they have stepped off and on', () => {
    const world = shaft();
    let player = goOn(world, placePlayer(0, 0.05, 0, RIGHT), 12);
    // It has brought them, and stays.
    player = goOn(world, player, 5);
    expect(player.y).toBeCloseTo(4, 3);
    player = goOn(world, player, 2, WALK);
    player = goOn(world, { ...player, yaw: Math.PI / 2 }, (player.x + 0.1) / 0.7, WALK);
    expect(Math.abs(player.x)).toBeLessThan(0.7);
    player = goOn(world, player, 12, STAND_STILL, 1, (now) => expect(now.standing).toBe(true));
    expect(player.y).toBeCloseTo(0.05, 3);
  });

  it('comes to whoever waits at its door', () => {
    const world = shaft();
    goOn(world, placePlayer(1.3, 4, 0, RIGHT), PATIENCE.waits + 10);
    expect(world.carrier.ride.moved).toBe(1);
    goOn(world, placePlayer(-1.2, 0, 0, RIGHT), PATIENCE.waits + 10);
    expect(world.carrier.ride.moved).toBe(0);
  });

  it('lets nobody off on its way, nor over the edge at the top while it is not there', () => {
    for (const yaw of [0, 1, 2, 3].map((k) => (k * Math.PI) / 2)) {
      const world = shaft();
      const player = goOn(world, placePlayer(0, 0.05, 0, yaw), 4, STAND_STILL);
      expect(world.carrier.ride.moved).toBeGreaterThan(0.2);
      goOn(world, player, 1.5, { ...WALK, fast: true }, 1, (now) => expect(Math.max(Math.abs(now.x), Math.abs(now.z))).toBeLessThan(0.75));
    }
    const { level } = shaft();
    let player = placePlayer(2, 4, 0, Math.PI / 2);
    for (let k = 0; k < 180; k++) player = tick(level, player, WALK);
    expect([player.x > 0.7, player.y > 3.9]).toEqual([true, true]);
  });

  it('does not come down on somebody, and goes on when they have gone', () => {
    const world = shaft();
    goOn(world, placePlayer(1.3, 4, 0, RIGHT), 10);
    // Called from below, and then somebody stands under it.
    goOn(world, placePlayer(-1.2, 0, 0, RIGHT), 4);
    const under = placePlayer(0, 0, 0, RIGHT);
    goOn(world, under, 20);
    expect(heightOf(world.carrier)).toBeGreaterThan(0.875);
    goOn(world, placePlayer(-1.2, 0, 0, RIGHT), 10);
    expect(world.carrier.ride.moved).toBe(0);
  });

  it('stands still while what drives it is out of order', () => {
    const ride = createRide(6);
    for (let k = 0; k < 600; k++) ride.tick(TICK, { isOn: true, isUnder: false }, false);
    expect(ride.moved).toBe(0);
    for (let k = 0; k < 600; k++) ride.tick(TICK, { isOn: true, isUnder: false });
    expect(ride.moved).toBe(1);
  });
});
