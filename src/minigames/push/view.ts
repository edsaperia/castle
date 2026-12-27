// The drawing of Dog's push on the minigame's stage: flagstones for the squares under a lamp, the plates, the crates and, once help
// comes, paw prints for the next move. Five draws.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { coverWithLid, setLid } from '../../castle/lid';
import { portcullis } from '../../props/doors';
import { metres } from '../../scale';
import { barrelsShape, crateShape, flagstonesShape, jointsShape, stoneSquaresShape, frameShape, pawsShape, plateShape, squareShape } from '../../props/pushThings';
import type { MinigameStage } from '../stage';
import { SQUARE } from './measures';
import { squareAt, type PushFloor } from './place';
import { AHEAD, next, type Way } from './puzzle';
import { grilleUp, type PushRun } from './run';

export interface PushView {
  /** `lift` is how far the room's lid is off, from 0 to 1. */
  draw(run: PushRun, lift: number): void;
  dispose(): void;
}

/** How the squares look: `?pushFloor=joints` shows only joints on the castle's own floor, for comparing (docs/PUSH.md). */
const floorLook = () => (typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('pushFloor') ?? '');

/** A crate fills so much of its square. */
export const CRATE = 0.82;
/** The lamp over the floor: how bright, and how high over it. */
const LAMP = { strength: 4, high: 1.7 };
/** With the lid off: nothing lower than a knee goes, and the room's walls are kept so high; it comes off from over the room. */
const KNEE = metres(0.45);
const KEPT = metres(2.2);
const OVER = metres(8);
/** Round the board, what is in front of it goes: more on the near side, where the dog's head and the crates' tops reach. */
const SEEN = { side: metres(0.3), near: metres(1), far: metres(0.1) };
/** The dark ground under the room: how far round, how far under its floor, and its colour. */
const UNDER = { reach: metres(60), below: metres(0.3), colour: 0x16130f };
/** Things on the floor stand so high over it, clear of its own stone. */
const LIFT = 0.004;
/** The flagstones' own thickness, which what stands on them stands on. */
const ON_STONE = 0.015 + 0.004;

export function createPushView({ group, carried, library }: MinigameStage, floor: PushFloor, run: PushRun): PushView {
  const { board } = run.puzzle;
  const material = lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true }), carried);
  // The squares: flagstones of the castle's carved stone, each its own tone with a dark joint round it; or only dark
  // joints on the castle's own floor.
  const isJoints = floorLook() === 'joints';
  const stone = isJoints ? new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 })
    : library ? library.get('Carved stone').clone() : new THREE.MeshLambertMaterial();
  stone.vertexColors = true;
  if (!isJoints) lightByCarried(stone, carried);
  const chalk = new THREE.Mesh(isJoints ? jointsShape(floor.open, floor.width, SQUARE)
    : flagstonesShape(floor.open, floor.width, SQUARE, library?.span('Carved stone') ?? 1, (square) => 0.82 + 0.16 * ((Math.sin(square * 12.9898) * 43758.5453) % 1 + 1) % 1), stone);
  chalk.receiveShadow = true;
  const turn = Math.atan2(-floor.right.z, floor.right.x);
  chalk.position.set(floor.origin.x, floor.origin.y + LIFT, floor.origin.z);
  chalk.rotation.y = turn;
  // A lamp over the middle of the floor, so that crates, stone and plates are told apart at a glance, by night too.
  const lamp = new THREE.PointLight(0xffdcae, LAMP.strength, 0, 2);
  const middle = squareAt(floor, Math.floor(floor.height / 2) * floor.width + Math.floor(floor.width / 2));
  lamp.position.set(middle.x, middle.y + LAMP.high, middle.z);
  // Dark ground a little under the floor, all round: from high over a room, where the rooms round it are not drawn, it is
  // what shows, and not the sky through them.
  const ground = new THREE.Mesh(new THREE.CircleGeometry(UNDER.reach, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: UNDER.colour }));
  ground.position.set(middle.x, floor.origin.y - UNDER.below, middle.z);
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
  /** A fainter frame round the crate a tap would take. */
  const aim = new THREE.Mesh(frameShape(SQUARE * 0.98), glow());
  (aim.material as THREE.MeshBasicMaterial).opacity = 0.45;
  // The board's stone squares, dark, so that a stump between two squares is plainly both of them.
  const stoneShape = stoneSquaresShape(floor.open, floor.width, floor.height, SQUARE);
  const stones = new THREE.Mesh(stoneShape ?? new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
  stones.visible = stoneShape !== undefined;
  stones.position.copy(chalk.position);
  stones.position.y += LIFT;
  stones.rotation.y = turn;
  // Barrels where the puzzle has stone and the room's floor has none: they can't be moved.
  const barrelSquares = run.puzzle.barrels ?? [];
  const barrels = new THREE.InstancedMesh(barrelsShape(SQUARE), material, Math.max(1, barrelSquares.length));
  barrels.count = barrelSquares.length;
  barrelSquares.forEach((square, i) => {
    const { x, y, z } = squareAt(floor, square);
    barrels.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, y + ON_STONE, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), square * 1.3), new THREE.Vector3(1, 1, 1)));
  });
  barrels.frustumCulled = false;
  // The grille the plates lift, the castle's own iron, cut by the lid as the walls round it are; it goes up into the wall.
  const grille = (floor.grille && library && portcullis(library, floor.grille.way)) || new THREE.Group();
  if (floor.grille) {
    grille.position.set(floor.grille.at.x, floor.grille.at.y, floor.grille.at.z);
    grille.rotation.y = floor.grille.yaw;
    coverWithLid(grille);
  }
  group.add(grille, chalk, lamp, ground, stones, barrels, ...plates, crates, paws, here, held, aim);
  const matrix = new THREE.Matrix4();
  const [place, quarter, size] = [new THREE.Vector3(), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(1, 1, 1)];
  const at = (square: number) => squareAt(floor, square);
  /** The world's way for a way on the floor. */
  const worldWay = (way: Way) => ({ x: floor.right.x * AHEAD[way][0] + floor.away.x * AHEAD[way][1], z: floor.right.z * AHEAD[way][0] + floor.away.z * AHEAD[way][1] });

  return {
    draw(own, lift) {
      const { state, moving } = own;
      if (floor.grille) grille.position.y = floor.grille.at.y + floor.grille.way.top * grilleUp(own);
      const half = SQUARE / 2;
      setLid(lift <= 0 ? undefined : {
        origin: floor.origin, right: floor.right, away: floor.away, room: floor.extent,
        board: { left: -half - SEEN.side, right: (floor.width - 1) * SQUARE + half + SEEN.side, near: -half - SEEN.near, far: (floor.height - 1) * SQUARE + half + SEEN.far },
        knee: OVER + (KNEE - OVER) * lift, walls: OVER + (KEPT - OVER) * lift,
      });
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
      const aimed = own.wouldTake;
      aim.visible = aimed !== undefined;
      if (aimed !== undefined) {
        const { x, y, z } = at(aimed);
        aim.position.set(x, y + ON_STONE + LIFT, z);
        aim.rotation.y = turn;
      }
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
      setLid(undefined);
      // Its iron is the castle's own material, and stays; only its shapes go.
      grille.traverse((one) => { if (one instanceof THREE.Mesh) one.geometry.dispose(); });
      group.remove(grille, chalk, lamp, ground, stones, barrels, ...plates, crates, paws, here, held, aim);
      lamp.dispose();
      for (const mesh of [chalk, ground, stones, paws, here, held, aim]) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
      for (const mesh of [...plates, crates, barrels]) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
      material.dispose();
    },
  };
}
