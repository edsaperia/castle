import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { animalNamed, CREW } from '../src/crew/crew';
import { createFigure, createPlayerFigure, figureGeometry } from '../src/crew/figure';
import { createMotion } from '../src/crew/motion';
import { placePlayer } from '../src/player/movement';
import { drawnPlaces } from './helpers/foxRecord';

// In grid units, 2 m each: the player's body is 0.875 tall (1.75 m) and 0.25 across its middle (0.5 m).

/** The box round an animal's skinned mesh as posed, in metres. */
function drawnBox(object: THREE.Object3D): THREE.Box3 {
  const box = new THREE.Box3().setFromArray(Array.from(drawnPlaces(object)));
  return new THREE.Box3(box.min.multiplyScalar(2), box.max.multiplyScalar(2));
}

/** By hand, in metres: how tall it stands at its ears or its cap, how high its paws hang, and its arms' length, shoulder to paw. */
const KNOWN: Record<string, { tall: readonly [number, number]; paw: readonly [number, number]; shoulder: number; arm: number; crown: number }> = {
  // Shoulders at 0.9 + 0.1 + 0.2 + 0.15; arms 0.27 and 0.24; the head's bone at 1.49, and the crown 0.2 over it.
  fox: { tall: [1.75, 1.95], paw: [0.7, 0.96], shoulder: 1.35, arm: 0.51, crown: 1.69 },
  // 0.35 + 0.07 + 0.12 + 0.075; 0.135 and 0.12; 0.71, and 0.33 × 1.16.
  mouse: { tall: [1.25, 1.42], paw: [0.44, 0.62], shoulder: 0.615, arm: 0.255, crown: 1.093 },
  // 0.27 + 0.07 + 0.12 + 0.06; 0.13 and 0.12; 0.63, and 0.33 × 1.16.
  bat: { tall: [1.2, 1.38], paw: [0.32, 0.52], shoulder: 0.52, arm: 0.25, crown: 1.013 },
  // 0.25 + 0.21 + 0.3 + 0.07; 0.15 and 0.13; 1.02, and 0.3 × 1.32.
  dachshund: { tall: [1.38, 1.55], paw: [0.48, 0.68], shoulder: 0.83, arm: 0.28, crown: 1.416 },
};

describe.each(CREW.map((animal) => [animal.name, animal] as const))('the %s, drawn', (name, animal) => {
  const known = KNOWN[name];

  it('is one draw, with its shadow in another', () => {
    const figure = createFigure(animal);
    const meshes: THREE.Mesh[] = [];
    figure.object.traverse((one) => { if (one instanceof THREE.Mesh) meshes.push(one); });
    expect(meshes.length).toBe(2);
    expect(meshes.filter((one) => one instanceof THREE.SkinnedMesh).length).toBe(1);
  });

  it('is few triangles, for a phone', () => {
    const triangles = figureGeometry(animal).getAttribute('position').count / 3;
    expect(triangles).toBeLessThan(3000);
    console.log(`the ${name}: ${triangles} triangles`);
  });

  it('is tied to its bones with whole weights, and has every colour it names', () => {
    const geometry = figureGeometry(animal);
    const [index, weight, colour] = ['skinIndex', 'skinWeight', 'color'].map((part) => geometry.getAttribute(part));
    const bones = Object.keys(animal.bones).length;
    for (let i = 0; i < weight.count; i++) {
      if (Math.abs(weight.getX(i) + weight.getY(i) - 1) > 1e-6 || index.getX(i) >= bones || index.getY(i) >= bones) throw new Error(`corner ${i}`);
    }
    expect(Array.from(colour.array).every(Number.isFinite)).toBe(true);
    for (const part of animal.parts()) if (part.colour !== 'own') expect(animal.colours[part.colour]).toBeDefined();
  });

  it('stands on its feet, as tall as it should be, and its body within the player\'s', () => {
    // As it is drawn, standing at rest: the skinned corners, with the fox's crossbow in the paws hidden.
    const figure = createFigure(animal);
    figure.place(0, 0, 0, 0);
    figure.apply(createMotion(0, animal.habits).pose());
    const box = drawnBox(figure.object);
    expect(box.min.y).toBeCloseTo(0, 1);
    expect(box.min.y).toBeGreaterThanOrEqual(-0.01);
    expect(box.max.y).toBeGreaterThan(known.tall[0]);
    expect(box.max.y).toBeLessThan(known.tall[1]);
    // No wider than the body's 0.5 m and a hand's breadth, but for the mouse's ears and tail; tails and muzzles stick out before and behind.
    expect(box.max.x - box.min.x).toBeLessThan(name === 'mouse' ? 0.86 : 0.62);
  });

  it('keeps its feet on the ground, walking, going faster and crouching', () => {
    const figure = createFigure(animal);
    for (const [pace, crouching] of [[0.7, false], [1.75, false], [0, true], [0.45, true]] as const) {
      const motion = createMotion(0, animal.habits);
      for (let i = 0; i < 120; i++) {
        motion.advance({ ...placePlayer(0, 0, (-pace * i) / 60, 0), vz: -pace, standing: true, crouching }, 1 / 60);
        if (i < 60 || i % 6 > 0) continue;
        figure.place(0, 0, 0, 0);
        figure.apply(motion.pose());
        const lowest = drawnBox(figure.object).min.y;
        // Neither into the floor by more than 2 cm, nor both feet off it by more than a hop, which is higher for the fox's long legs.
        expect(lowest).toBeGreaterThan(-0.02);
        expect(lowest).toBeLessThan(name === 'fox' ? 0.18 : 0.08);
      }
    }
  });

  it('carries what is hung on its hand along with the hand', () => {
    const figure = createFigure(animal);
    const thing = new THREE.Object3D();
    figure.attach('handR').add(thing);
    const motion = createMotion(0, animal.habits);
    const where = () => {
      figure.object.updateMatrixWorld(true);
      return thing.getWorldPosition(new THREE.Vector3());
    };
    figure.place(0, 0, 0, 0);
    figure.apply(motion.pose());
    const resting = where();
    // The hand is at the side or before the body, on the right, +x.
    expect(resting.y * 2).toBeGreaterThan(known.paw[0]);
    expect(resting.y * 2).toBeLessThan(known.paw[1]);
    // The fox's hang at its sides; the others' are held in before them, or have smaller bodies to hang by.
    expect(resting.x).toBeGreaterThan(name === 'fox' ? 0.08 : 0.01);
    const ahead = { arms: [{ swing: 0, spread: 0, bend: 0 }, { swing: Math.PI / 2, spread: 0, bend: 0 }], bob: 0, roll: 0, breath: 0 } as const;
    figure.apply(motion.pose(ahead));
    // Raised straight ahead, -z, at the shoulder's height, and an arm's length out in front.
    const raised = where();
    expect(Math.abs(-raised.z * 2 - known.arm)).toBeLessThan(name === 'fox' ? 0.01 : 0.03);
    expect(raised.y * 2).toBeCloseTo(known.shoulder, 2);
    figure.place(3, 1, 0, 0);
    figure.apply(motion.pose(ahead));
    expect(where().x - raised.x).toBeCloseTo(3, 5);
  });

  it('has a place for a crown on top of its head, clear of it', () => {
    const figure = createFigure(animal);
    figure.place(0, 0, 0, 0);
    const head = figure.attach('head');
    head.updateWorldMatrix(true, false);
    expect(new THREE.Vector3().setFromMatrixPosition(head.matrixWorld).y * 2).toBeCloseTo(known.crown, 3);
  });
});

describe('the bat\'s wings', () => {
  /** How far across they reach, in metres, after a second of standing, or of falling. */
  const across = (standing: boolean) => {
    const bat = animalNamed('bat');
    const [figure, motion] = [createFigure(bat), createMotion(0, bat.habits)];
    for (let i = 0; i < 60; i++) motion.advance({ ...placePlayer(0, 0, 0, 0), standing, vy: standing ? 0 : -2 }, 1 / 60);
    figure.place(0, 0, 0, 0);
    figure.apply(motion.pose());
    const box = drawnBox(figure.object);
    return box.max.x - box.min.x;
  };

  it('are folded about it when it stands', () => expect(across(true)).toBeLessThan(0.6));
  it('open to more than a metre across when it falls', () => expect(across(false)).toBeGreaterThan(1));
});

describe('the player\'s own figure', () => {
  it('becomes another animal where it stands, with the same material, and goes on from there', () => {
    const player = createPlayerFigure(animalNamed('fox'));
    const { object, material } = player;
    player.become(animalNamed('dachshund'));
    expect(player.animal.name).toBe('dachshund');
    const drawn: THREE.SkinnedMesh[] = [];
    object.traverse((one) => { if (one instanceof THREE.SkinnedMesh) drawn.push(one); });
    // Only the one, and lit by what lit the last.
    expect(drawn.length).toBe(1);
    expect(drawn[0].material).toBe(material);
    expect(player.object).toBe(object);
    player.place(0, 0, 0, 0);
    player.apply(createMotion(0, player.animal.habits).pose());
    // The dachshund's height, 1.48 m, not the fox's 1.88 m.
    expect(drawnBox(object).max.y).toBeLessThan(1.6);
  });

  it('is the fox for a name that is nobody\'s', () => {
    expect(animalNamed('wolf').name).toBe('fox');
    expect(animalNamed('bat').name).toBe('bat');
  });
});
