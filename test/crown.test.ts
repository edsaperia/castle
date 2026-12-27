import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer, type Wish } from '../src/player/movement';
import { createFigure } from '../src/crew/figure';
import { FOX } from '../src/crew/fox';
import { createWalk } from '../src/player/walk';
import { createAbilities } from '../src/play/abilities';
import { placeThing, thingAimedAt } from '../src/play/carry';
import { createHits } from '../src/play/hits';
import { vec } from '../src/play/vec';

// Grid units (2 m each); the eye is 0.8 over the feet, and the hands reach 1.1.
const TICK = 1 / 60;
const UP: Wish = { right: 0, forward: 1, fast: false };
const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const floor = () => box(-40, -0.1, -40, 40, 0, 40);
/** A wall 3 high whose face is at z = -5. */
const wall = () => box(-5, 0, -5.4, 5, 3, -5);
/** The crown's stand: its top, where the crown stands, 0.25 up and 0.7 before the eye. */
const STAND_TOP = vec(0, 0.25, -0.7);
/** The eye looking at the crown's middle, 0.11 over the stand. */
const atCrown = { x: 0, y: 0.8, z: 0, yaw: 0, pitch: Math.atan2(0.36 - 0.8, 0.7) };
/** Looking down at the floor 0.5 ahead, where nothing is. */
const atFloor = { x: 0, y: 0.8, z: 0, yaw: 0, pitch: Math.atan2(-0.8, 0.5) };

function crownOnItsStand() {
  const abilities = createAbilities(createMeshLevel([floor(), wall(), box(-0.1, 0, -0.8, 0.1, 0.25, -0.6)]), createHits());
  const crown = placeThing(abilities.things, 'Crown', STAND_TOP);
  return { abilities, crown };
}

describe('the crown', () => {
  it('goes on the head when it is picked up, which leaves the hands free for the crossbow', () => {
    const { abilities, crown } = crownOnItsStand();
    abilities.use(atCrown);
    expect(abilities.things.worn).toBe(crown);
    expect(crown.state).toBe('worn');
    expect(abilities.things.held).toBeUndefined();
    abilities.fire({ x: 0, y: 0.8, z: 0, yaw: 0, pitch: 0 });
    expect(abilities.quarrels.bolts).toHaveLength(1);
    expect(abilities.things.worn).toBe(crown);
    // Worn, it is never what the eye is on.
    expect(thingAimedAt(abilities.things, vec(0, 0.8, 0), vec(0, 1, 0))).toBeUndefined();
  });

  it('is taken off into the hands by Use with nothing to pick up, and put down by Use again', () => {
    const { abilities, crown } = crownOnItsStand();
    abilities.use(atCrown);
    abilities.use(atFloor);
    expect(abilities.things.worn).toBeUndefined();
    expect(abilities.things.held).toBe(crown);
    abilities.use(atFloor);
    expect(abilities.things.held).toBeUndefined();
    expect(crown).toMatchObject({ state: 'resting', at: { y: expect.closeTo(0, 6), z: expect.closeTo(-0.5, 6) } });
  });

  it('can be picked up from inside the block that its stand is met as', () => {
    // The castle's stand is met as one block up to the crown's top: 0.21 round and 0.72 high (src/castle/crown.ts).
    const abilities = createAbilities(createMeshLevel([floor(), new THREE.CylinderGeometry(0.21, 0.21, 0.72, 8).translate(0, 0.36, -0.7)]), createHits());
    const crown = placeThing(abilities.things, 'Crown', vec(0, 0.5, -0.7));
    abilities.use({ x: 0, y: 0.8, z: 0, yaw: 0, pitch: Math.atan2(0.61 - 0.8, 0.7) });
    expect(abilities.things.worn).toBe(crown);
  });

  it('stays on while climbing', () => {
    const level = createMeshLevel([floor(), wall()]);
    const abilities = createAbilities(level, createHits());
    const crown = placeThing(abilities.things, 'Crown', vec(0, 0, -4.4));
    const walk = createWalk(level, { ...placePlayer(0, 0, -4.8), standing: true });
    abilities.use({ x: 0, y: 0.8, z: -4.8, yaw: Math.PI, pitch: Math.atan2(0.11 - 0.8, 0.4) });
    expect(abilities.things.worn).toBe(crown);
    abilities.grab(true);
    for (let i = 0; i < 60; i++) walk.advance(TICK, UP, abilities.ownTick(UP));
    expect(abilities.grip?.on).toBe('wall');
    expect(walk.player.y).toBeCloseTo(0.35, 2);
    expect(abilities.things.worn).toBe(crown);
  });

  it('goes back to its stand when the player starts again, worn or held', () => {
    const { abilities, crown } = crownOnItsStand();
    abilities.use(atCrown);
    abilities.letGo();
    expect(abilities.things.worn).toBeUndefined();
    expect(crown).toMatchObject({ state: 'resting', at: STAND_TOP });
    abilities.use(atCrown);
    abilities.use(atFloor);
    expect(abilities.things.held).toBe(crown);
    abilities.letGo();
    expect(abilities.things.held).toBeUndefined();
    expect(crown).toMatchObject({ state: 'resting', at: STAND_TOP });
  });
});

describe("the fox's head", () => {
  it('has a place for a crown on top, between the ears', () => {
    const fox = createFigure(FOX);
    fox.place(0, 0, 0, 0);
    const head = fox.attach('head');
    head.updateWorldMatrix(true, false);
    const at = new THREE.Vector3().setFromMatrixPosition(head.matrixWorld);
    // Up the bones from the feet: 0.9 + 0.1 + 0.2 + 0.19 + 0.1, then 0.2 over the head; 2 m to a unit.
    expect(at.x).toBeCloseTo(0, 6);
    expect(at.y).toBeCloseTo(1.69 / 2, 6);
    expect(at.z).toBeCloseTo(0.02 / 2, 6);
    // Above where the ears grow, 0.155 over the head, and between them, 0.078 to each side.
    expect(at.y).toBeGreaterThan(1.645 / 2);
    fox.dispose();
  });
});
