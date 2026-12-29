// The drawing of Dog's push on the minigame's stage: flagstones for the squares under a lamp, the plates, the crates and, once help
// comes, paw prints for the next move. Five draws.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { coverWithLid, setLid } from '../../castle/lid';
import { portcullis } from '../../props/doors';
import { metres } from '../../scale';
import { barrelsShape, crateShape, sackShape, flagstonesShape, jointsShape, stoneSquaresShape, frameShape, pawsShape, plateShape, squareShape } from '../../props/pushThings';
import type { MinigameStage } from '../stage';
import { SQUARE } from './measures';
import { squareAt, type PushFloor } from './place';
import { AHEAD, next, type Way } from './puzzle';
import { GRILLE_RISES, GRILLE_WAITS, grilleRise, grilleUp, type PushRun } from './run';
import type { CellRun } from './cellRun';
import { blockedWay } from './cells';
import type { CellFloor } from './cellsOnPage';
import type { DogsThings } from '../../heist/dogsThings';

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
      if (floor.grille) grille.position.y = floor.grille.at.y + grilleRise(floor.grille.way) * grilleUp(own);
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

/** On the castle's own cells: a crate or a pair of sacks is so wide, in grid units, and the dog's mark round it so wide. */
export const CELL_THING = 1.1;
const CELL_MARK = 0.55;
/** A cell's outline is a band from its rim in to so much of the way to its middle. */
const CELL_BAND = 0.9;
/** A side of a cell as it is outlined: how far in its band reaches, as a share of the way to the middle, its colour and how solid. */
const EDGES = {
  wide: { inner: CELL_BAND, tint: 0xf3d27a, alpha: 0.45 },
  narrow: { inner: 0.94, tint: 0xe0873a, alpha: 0.8 },
  wall: { inner: 0.8, tint: 0x1a0f07, alpha: 0.92 },
} as const;
/** A wall inside the board: between these shares of the way from a cell's middle to its rim, so high in grid units, and its tints. */
const RIDGE = { outer: 0.98, inner: 0.86, high: 0.28, side: 0x24160b, top: 0x6b5338 } as const;
/** How far the grille stirs while the plate is held, before all is done: a share of its way up. */
const GRILLE_STIRS = 0.12;
/** The dog's own way on: a dashed pale band inside the cell's others, three dashes a side. */
const EXIT = { outer: 0.62, inner: 0.46, tint: 0xfff4d6, alpha: 0.95, dashes: [[0.08, 0.28], [0.4, 0.6], [0.72, 0.92]] as const };
/** The cells beside the board are darkened so much, from a little over the floor: over what is left of their walls too. */
const BESIDE_DARK = 0.82;
const BESIDE_UP = metres(0.05);
/** The lamp on the grille at the end: how bright. */
const GRILLE_LAMP = 1.2;

/**
 * The drawing of Dog's push on the castle's own cells (#94): the plates, crates, sacks, a mark round the cell the dog is on
 * and round the sack it holds, paw prints on the thing moved last once it can no longer be done, and the grille the plate
 * lifts. The room's lid comes off over the whole board.
 */
export function createCellView({ group, carried, library }: MinigameStage, floor: CellFloor, run: CellRun): { draw(run: CellRun, lift: number): void; dispose(): void } {
  const { board } = run;
  const material = lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true }), carried);
  const lamp = new THREE.PointLight(0xffdcae, LAMP.strength * 2, 0, 2);
  lamp.position.set(floor.middle.x, floor.middle.y + LAMP.high * 1.6, floor.middle.z);
  const plates = [false, true].map((isHeld) => {
    const mesh = new THREE.InstancedMesh(plateShape(CELL_THING, isHeld), material, Math.max(1, board.plates.length));
    mesh.frustumCulled = false;
    return mesh;
  });
  const crates = new THREE.InstancedMesh(crateShape(CELL_THING), material, Math.max(1, run.start.crates.length));
  const sacks = new THREE.InstancedMesh(sackShape(CELL_THING), material, Math.max(1, run.start.sacks.length));
  for (const mesh of [crates, sacks]) mesh.frustumCulled = false;
  const glow = (opacity: number) => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  /** How far up the grille is, from 0 to 1 before it is eased, and the run's time at the last picture. */
  let [grilleShare, drawnAt] = [0, 0];
  // A ring round the dog's cell: nothing like a plate.
  const here = new THREE.Mesh(new THREE.RingGeometry(CELL_MARK * 0.8, CELL_MARK, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  const held = new THREE.Mesh(frameShape(CELL_THING * 1.05), glow(0.9));
  const aim = new THREE.Mesh(frameShape(CELL_THING * 1.05), glow(0.45));
  const paws = new THREE.Mesh(pawsShape(CELL_THING), glow(0.85));
  const grille = (floor.grille && library && portcullis(library, floor.grille.way)) || new THREE.Group();
  if (floor.grille) {
    grille.position.set(floor.grille.at.x, floor.grille.at.y, floor.grille.at.z);
    grille.rotation.y = floor.grille.yaw;
  }
  // A lamp on the grille from where it is seen at the end, so that it is seen to go up.
  const onGrille = new THREE.PointLight(0xffd9a8, 0, 0, 2);
  if (floor.grille && floor.seen) {
    const { at, way } = floor.grille;
    const k = 0.45;
    onGrille.position.set(at.x + (floor.seen.x - at.x) * k, at.y + way.top * 0.8, at.z + (floor.seen.z - at.z) * k);
  }
  group.add(onGrille);
  // Each cell of the board outlined, a band just inside its rim, so that it is plain where a thing can stand.
  // Each cell outlined, a band just inside its rim, coloured side by side: gold where a thing goes through, orange where only
  // the dog does, and dark where there is a wall; inside that, the plate's cell ringed in gold and Mouse's way in blue.
  const band: number[] = [];
  const tints: number[] = [];
  const colour = new THREE.Color();
  const strip = (i: number, k: number, outer: number, inner: number, tint: number, alpha: number, [from, to] = [0, 1]) => {
    const { x, z, rim = [] } = board.cells[i];
    const y = floor.floors[i] + LIFT * 1.5;
    // A share of the way along the side, from its corner k to the next, and a share of the way out from the middle.
    const at = (along: number, share: number) => {
      const [[ax, az], [bx, bz]] = [rim[k % rim.length], rim[(k + 1) % rim.length]];
      const [rx, rz] = [ax + (bx - ax) * along, az + (bz - az) * along];
      return [x + (rx - x) * share, y, z + (rz - z) * share];
    };
    band.push(...at(from, outer), ...at(to, outer), ...at(to, inner), ...at(from, outer), ...at(to, inner), ...at(from, inner));
    colour.set(tint);
    for (let n = 0; n < 6; n++) tints.push(colour.r, colour.g, colour.b, alpha);
  };
  board.cells.forEach(({ rim = [], edges = [] }, i) => {
    rim.forEach((_, k) => {
      const edge = edges[k] ?? 'wide';
      strip(i, k, 1, EDGES[edge].inner, EDGES[edge].tint, EDGES[edge].alpha);
      if (board.plates.includes(i)) strip(i, k, 0.86, 0.64, 0xffc640, 0.95);
      else if (board.clear.includes(i)) strip(i, k, 0.86, 0.7, 0x8fd0ff, 0.7);
      // The dog's own way on, which must be left open: dashed, and pale, to be told from Mouse's blue by anyone (#466).
      if (i === board.exit) for (const [from, to] of EXIT.dashes) strip(i, k, EXIT.outer, EXIT.inner, EXIT.tint, EXIT.alpha, [from, to]);
    });
  });
  const outlines = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(band, 3)).setAttribute('color', new THREE.Float32BufferAttribute(tints, 4)),
    new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
  outlines.frustumCulled = false;
  // While something stands in the dog's way on, the cells of its way there dashed as the way on is, so that what stands in
  // it is seen: a stranger was told of it, and saw only the far cell dashed (#466).
  const wayMaterial = new THREE.MeshBasicMaterial({ color: EXIT.tint, transparent: true, opacity: EXIT.alpha * 0.8, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  const wayMarks = board.cells.map(({ x, z, rim = [] }, i) => {
    const places: number[] = [];
    const y = floor.floors[i] + LIFT * 1.5;
    rim.forEach((_, k) => {
      const [[ax, az], [bx, bz]] = [rim[k], rim[(k + 1) % rim.length]];
      const at = (along: number, share: number) => [x + (ax + (bx - ax) * along - x) * share, y, z + (az + (bz - az) * along - z) * share];
      for (const [from, to] of EXIT.dashes) places.push(...at(from, EXIT.outer), ...at(to, EXIT.outer), ...at(to, EXIT.inner), ...at(from, EXIT.outer), ...at(to, EXIT.inner), ...at(from, EXIT.inner));
    });
    const mark = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(places, 3)), wayMaterial);
    mark.frustumCulled = false;
    mark.visible = false;
    return mark;
  });
  const wayOn = new THREE.Group();
  wayOn.add(...wayMarks);
  group.add(wayOn);
  // A wall inside the board stands up as a low ridge, for drawn flat it was taken for a line on the floor, and walked into (#466).
  const ridgePlaces: number[] = [];
  const ridgeTints: number[] = [];
  board.cells.forEach(({ x, z, rim = [], edges = [] }, i) => rim.forEach((_, k) => {
    if (edges[k] !== 'wall') return;
    const y = floor.floors[i];
    const at = (corner: number, share: number, up: number) => { const [rx, rz] = rim[corner % rim.length]; return [x + (rx - x) * share, y + up, z + (rz - z) * share]; };
    const face = (a: number[], b: number[], c: number[], d: number[], tint: number) => {
      ridgePlaces.push(...a, ...b, ...c, ...a, ...c, ...d);
      colour.set(tint);
      for (let n = 0; n < 6; n++) ridgeTints.push(colour.r, colour.g, colour.b);
    };
    const [outer, inner] = [RIDGE.outer, RIDGE.inner];
    face(at(k, outer, 0), at(k + 1, outer, 0), at(k + 1, outer, RIDGE.high), at(k, outer, RIDGE.high), RIDGE.side);
    face(at(k, inner, 0), at(k + 1, inner, 0), at(k + 1, inner, RIDGE.high), at(k, inner, RIDGE.high), RIDGE.side);
    face(at(k, outer, RIDGE.high), at(k + 1, outer, RIDGE.high), at(k + 1, inner, RIDGE.high), at(k, inner, RIDGE.high), RIDGE.top);
  }));
  const ridges = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(ridgePlaces, 3)).setAttribute('color', new THREE.Float32BufferAttribute(ridgeTints, 3)),
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  ridges.frustumCulled = false;
  // The cells round the board that are not on it, darkened, so that what can be stood on stands out.
  const shade: number[] = [];
  for (const rim of floor.beside) {
    for (let k = 1; k + 1 < rim.length; k++) for (const [x, z] of [rim[0], rim[k], rim[k + 1]]) shade.push(x, floor.middle.y + BESIDE_UP, z);
  }
  const besideMaterial = new THREE.MeshBasicMaterial({ color: UNDER.colour, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 });
  const beside = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(shade, 3)), besideMaterial);
  beside.frustumCulled = false;
  group.add(beside, ridges);
  group.add(grille, lamp, outlines, ...plates, crates, sacks, here, held, aim, paws);
  const matrix = new THREE.Matrix4();
  const [place, turned, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)];
  const up = new THREE.Vector3(0, 1, 0);
  const cellAt = (cell: number) => ({ ...board.cells[cell], y: floor.floors[cell] });
  /** Where a thing stands as a step moves it: from its cell toward the next, part of the way. */
  const thingsAt = (from: readonly number[], to: readonly number[], k: number) => from.map((cell) => {
    const gone = !to.includes(cell);
    const into = gone ? to.find((one) => !from.includes(one)) : undefined;
    const [a, b] = [cellAt(cell), into === undefined ? undefined : cellAt(into)];
    return b ? { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, cell } : { ...a, cell };
  });
  const placeAll = (mesh: THREE.InstancedMesh, at: readonly { x: number; y: number; z: number; cell: number }[], turn: (cell: number) => number) => {
    mesh.count = at.length;
    at.forEach(({ x, y, z, cell }, i) => mesh.setMatrixAt(i, matrix.compose(place.set(x, y + LIFT, z), turned.setFromAxisAngle(up, turn(cell)), size)));
    mesh.instanceMatrix.needsUpdate = true;
  };
  const mark = (mesh: THREE.Object3D, cell: number | undefined) => {
    mesh.visible = cell !== undefined;
    if (cell === undefined) return;
    const { x, y, z } = cellAt(cell);
    mesh.position.set(x, y + LIFT * 2, z);
    mesh.rotation.y = floor.yaw;
  };
  return {
    draw(own, lift) {
      const { state, moving } = own;
      // While the plate is held it stirs, and settles again if the crate leaves it; it goes up only once all is done and the
      // picture has cut to it, for nobody saw it go up when it rose at once (#350, #466).
      const isHeld = board.plates.length > 0 && board.plates.every((plate) => state.crates.includes(plate));
      const isShown = own.took < own.time && own.time - own.took >= GRILLE_WAITS;
      const wanted = isShown ? 1 : isHeld ? GRILLE_STIRS : 0;
      const towards = Math.max(0, own.time - drawnAt) / GRILLE_RISES;
      grilleShare = grilleShare < wanted ? Math.min(wanted, grilleShare + towards) : Math.max(wanted, grilleShare - towards);
      drawnAt = own.time;
      if (floor.grille) grille.position.y = floor.grille.at.y + grilleRise(floor.grille.way) * grilleShare * grilleShare * (3 - 2 * grilleShare);
      // Once it is over, the castle draws the things where Dog left them, and this draws nothing.
      const isOver = own.result !== undefined;
      for (const one of [grille, lamp, outlines, ridges, ...plates, crates, sacks, here, held, aim, paws, beside, wayOn]) one.visible = !isOver;
      const isClear = board.clear.every((cell) => !state.crates.includes(cell) && !state.sacks.includes(cell));
      const way = new Set(isHeld && isClear && own.took >= own.time && !moving ? blockedWay(board, state) ?? [] : []);
      wayMarks.forEach((mark, i) => { mark.visible = way.has(i) && i !== board.exit; });
      if (isOver) {
        setLid(undefined);
        onGrille.intensity = 0;
        return;
      }
      onGrille.intensity = own.took < own.time ? GRILLE_LAMP : 0;
      besideMaterial.opacity = BESIDE_DARK * lift;
      beside.visible = lift > 0;
      setLid(lift <= 0 ? undefined : { origin: floor.middle, right: floor.right, away: floor.away, room: floor.walls, board: floor.board, knee: OVER + (KNEE - OVER) * lift, walls: OVER + (KEPT - OVER) * lift });
      const counts = [0, 0];
      for (const plate of board.plates) {
        const isHeld = state.crates.includes(plate) ? 1 : 0;
        const { x, y, z } = cellAt(plate);
        plates[isHeld].setMatrixAt(counts[isHeld]++, matrix.compose(place.set(x, y + LIFT, z), turned.setFromAxisAngle(up, floor.yaw), size));
      }
      plates.forEach((mesh, k) => {
        mesh.count = counts[k];
        mesh.instanceMatrix.needsUpdate = true;
      });
      const k = moving ? Math.min(1, moving.done) : 0;
      const [from, to] = moving ? [moving.from, moving.to] : [state, state];
      placeAll(crates, thingsAt(from.crates, to.crates, k), () => floor.yaw);
      // A sack lies with its neck toward the dog, as it is dragged.
      const dog = moving ? moving.to.dog : state.dog;
      placeAll(sacks, thingsAt(from.sacks, to.sacks, k), (cell) => {
        const [a, b] = [cellAt(cell), cellAt(dog)];
        return cell === dog ? floor.yaw : Math.atan2(-(b.x - a.x), -(b.z - a.z));
      });
      mark(here, dog);
      mark(held, moving ? undefined : own.holding);
      mark(aim, moving ? undefined : own.wouldTake);
      const prints = moving ? undefined : own.prints;
      paws.visible = prints !== undefined;
      if (prints) {
        const [a, b] = [cellAt(prints.at), cellAt(prints.back)];
        paws.position.set((a.x * 2 + b.x) / 3, Math.max(a.y, b.y) + CELL_THING * 0.62 + LIFT * 3, (a.z * 2 + b.z) / 3);
        paws.rotation.set(0, Math.atan2(-(b.x - a.x), -(b.z - a.z)), 0);
      }
      group.updateMatrixWorld(true);
    },
    dispose() {
      setLid(undefined);
      grille.traverse((one) => { if (one instanceof THREE.Mesh) one.geometry.dispose(); });
      group.remove(beside, ridges, onGrille, wayOn);
      for (const mark of wayMarks) mark.geometry.dispose();
      wayMaterial.dispose();
      onGrille.dispose();
      beside.geometry.dispose();
      besideMaterial.dispose();
      group.remove(grille, lamp, outlines, ...plates, crates, sacks, here, held, aim, paws);
      lamp.dispose();
      for (const mesh of [here, held, aim, paws, outlines, ridges]) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
      for (const mesh of [...plates, crates, sacks]) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
      material.dispose();
    },
  };
}

/**
 * Dog's things on the castle's own cells as they stand while the push is not played (src/minigames/standing.ts): crates,
 * sacks, the plates and the grille, from when the heist's plan has them there until Dog moves them, and where Dog left them.
 */
export function createCellStandingView({ group, carried, library }: MinigameStage, thingsOf: () => DogsThings): { idle(): void; shown(isShown: boolean): void; dispose(): void } {
  const material = lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true }), carried);
  const first = thingsOf();
  const meshes = [crateShape(CELL_THING), sackShape(CELL_THING), plateShape(CELL_THING, false), plateShape(CELL_THING, true)].map((shape, k) => {
    const most = Math.max(1, k === 0 ? first.crates.length : k === 1 ? first.sacks.length : first.plates.length);
    const mesh = new THREE.InstancedMesh(shape, material, most);
    mesh.frustumCulled = false;
    mesh.count = 0;
    return mesh;
  });
  const grille = (first.grille && library && portcullis(library, first.grille.way)) || new THREE.Group();
  if (first.grille) {
    grille.position.set(first.grille.at.x, first.grille.at.y, first.grille.at.z);
    grille.rotation.y = first.grille.yaw;
  }
  const own = new THREE.Group();
  own.add(grille, ...meshes);
  group.add(own);
  const turned = new THREE.Matrix4();
  return {
    idle() {
      const things = thingsOf();
      for (const mesh of meshes) mesh.count = 0;
      const put = (mesh: THREE.InstancedMesh, { x, y, z }: { x: number; y: number; z: number }) => {
        if (mesh.count < mesh.instanceMatrix.count) mesh.setMatrixAt(mesh.count++, turned.makeRotationY(things.yaw).setPosition(x, y + LIFT, z));
      };
      for (const at of things.crates) put(meshes[0], at);
      for (const at of things.sacks) put(meshes[1], at);
      for (const { at, held } of things.plates) put(meshes[held ? 3 : 2], at);
      for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
      if (things.grille) grille.position.y = things.grille.at.y + (things.grille.isUp ? grilleRise(things.grille.way) : 0);
      own.updateMatrixWorld(true);
    },
    shown(isShown) { own.visible = isShown; },
    dispose() {
      group.remove(own);
      grille.traverse((one) => { if (one instanceof THREE.Mesh) one.geometry.dispose(); });
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
      material.dispose();
    },
  };
}
