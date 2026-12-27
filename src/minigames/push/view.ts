// The drawing of Dog's push on the minigame's stage: flagstones for the squares under a lamp, the plates, the crates and, once help
// comes, paw prints for the next move. Five draws.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { crateShape, flagstonesShape, frameShape, pawsShape, plateShape, squareShape } from '../../props/pushThings';
import type { MinigameStage } from '../stage';
import { SQUARE } from './measures';
import { squareAt, type PushFloor } from './place';
import { AHEAD, next, type Way } from './puzzle';
import type { PushRun } from './run';

export interface PushView { draw(run: PushRun): void; dispose(): void }

/** A crate fills so much of its square. */
export const CRATE = 0.82;
/** The lamp over the floor: how bright, and how high over it. */
const LAMP = { strength: 4, high: 1.7 };
/** Things on the floor stand so high over it, clear of its own stone. */
const LIFT = 0.004;
/** The flagstones' own thickness, which what stands on them stands on. */
const ON_STONE = 0.015 + 0.004;

export function createPushView({ group, carried, library }: MinigameStage, floor: PushFloor, run: PushRun): PushView {
  const { board } = run.puzzle;
  const material = lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true }), carried);
  // The squares are flagstones of the castle's own carved stone, each its own tone, with a dark joint round it.
  const stone = library ? library.get('Carved stone').clone() : new THREE.MeshLambertMaterial();
  stone.vertexColors = true;
  lightByCarried(stone, carried);
  const chalk = new THREE.Mesh(flagstonesShape(floor.open, floor.width, SQUARE, library?.span('Carved stone') ?? 1, (square) => 0.82 + 0.16 * ((Math.sin(square * 12.9898) * 43758.5453) % 1 + 1) % 1), stone);
  chalk.receiveShadow = true;
  const turn = Math.atan2(-floor.right.z, floor.right.x);
  chalk.position.set(floor.origin.x, floor.origin.y + LIFT, floor.origin.z);
  chalk.rotation.y = turn;
  // A lamp over the middle of the floor, so that crates, stone and plates are told apart at a glance, by night too.
  const lamp = new THREE.PointLight(0xffdcae, LAMP.strength, 0, 2);
  const middle = squareAt(floor, Math.floor(floor.height / 2) * floor.width + Math.floor(floor.width / 2));
  lamp.position.set(middle.x, middle.y + LAMP.high, middle.z);
  const plates = [false, true].map((isHeld) => {
    const mesh = new THREE.InstancedMesh(plateShape(SQUARE, isHeld), material, board.plates.length);
    mesh.frustumCulled = false;
    return mesh;
  });
  const crates = new THREE.InstancedMesh(crateShape(SQUARE * CRATE), material, Math.max(1, run.state.crates.length));
  crates.frustumCulled = false;
  const paws = new THREE.Mesh(pawsShape(SQUARE), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
  const glow = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  /** The square the dog is on, or going to, so that its row is plain; and a frame round the crate it holds. */
  const here = new THREE.Mesh(squareShape(SQUARE), glow());
  const held = new THREE.Mesh(frameShape(SQUARE * 0.98), glow());
  (held.material as THREE.MeshBasicMaterial).opacity = 0.9;
  group.add(chalk, lamp, ...plates, crates, paws, here, held);
  const matrix = new THREE.Matrix4();
  const [place, quarter, size] = [new THREE.Vector3(), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(1, 1, 1)];
  const at = (square: number) => squareAt(floor, square);
  /** The world's way for a way on the floor. */
  const worldWay = (way: Way) => ({ x: floor.right.x * AHEAD[way][0] + floor.away.x * AHEAD[way][1], z: floor.right.z * AHEAD[way][0] + floor.away.z * AHEAD[way][1] });

  return {
    draw(own) {
      const { state, moving } = own;
      // The plates, dull or lit by what stands on them.
      const counts = [0, 0];
      for (const plate of board.plates) {
        const isHeld = state.crates.includes(plate) ? 1 : 0;
        const { x, y, z } = at(plate);
        plates[isHeld].setMatrixAt(counts[isHeld]++, matrix.compose(place.set(x, y + ON_STONE, z), quarter, size));
      }
      plates.forEach((mesh, k) => {
        mesh.count = counts[k];
        mesh.instanceMatrix.needsUpdate = true;
      });
      // The crates, the one being moved part of the way.
      const moved = moving && moving.what !== 'walk' ? { from: moving.from.crates.find((one) => !moving.to.crates.includes(one))!, to: moving.to.crates.find((one) => !moving.from.crates.includes(one))! } : undefined;
      const shown = moving && moved ? moving.from.crates : state.crates;
      crates.count = shown.length;
      shown.forEach((square, i) => {
        const from = at(square);
        let { x, z } = from;
        if (moved && square === moved.from) {
          const to = at(moved.to);
          const k = Math.min(1, moving!.done);
          [x, z] = [from.x + (to.x - from.x) * k, from.z + (to.z - from.z) * k];
        }
        crates.setMatrixAt(i, matrix.compose(place.set(x, from.y + ON_STONE, z), quarter, size));
      });
      crates.instanceMatrix.needsUpdate = true;
      const dogAt = at(moving ? moving.to.dog : state.dog);
      here.position.set(dogAt.x, dogAt.y + ON_STONE + LIFT * 0.5, dogAt.z);
      here.rotation.y = turn;
      const grip = own.holding ? next(board, state.dog, own.facing) : -1;
      held.visible = grip >= 0 && !moving;
      if (held.visible) {
        const { x, y, z } = at(grip);
        held.position.set(x, y + ON_STONE + LIFT, z);
        held.rotation.y = turn;
      }
      // The next move, once help comes: prints from the dog's side of the crate, the way it is to go.
      paws.visible = own.help !== undefined && !moving;
      if (own.help) {
        const { crate, way } = own.help;
        const ahead = next(board, crate, way);
        const { x, y, z } = at(ahead >= 0 ? ahead : crate);
        const w = worldWay(way);
        paws.position.set(x - w.x * SQUARE * 0.35, y + ON_STONE + LIFT, z - w.z * SQUARE * 0.35);
        paws.rotation.set(0, Math.atan2(-w.x, -w.z), 0);
      }
      group.updateMatrixWorld(true);
    },
    dispose() {
      group.remove(chalk, lamp, ...plates, crates, paws, here, held);
      lamp.dispose();
      for (const mesh of [chalk, paws, here, held]) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
      for (const mesh of [...plates, crates]) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
      material.dispose();
    },
  };
}
