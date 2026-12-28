import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEMO_RECIPE, firstPlan, buildLand } from '../src/castle/createCastle';
import { OUTDOORS } from '../src/castle/doors';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { extentOf, ExtentMaker, REACH } from '../src/castle/extents';
import { propsOf } from '../src/castle/features';
import { makeLand, type Land } from '../src/castle/land';
import { ballOf, type MeshData } from '../src/castle/meshData';
import { LOOK_AGAIN } from '../src/castle/outlook';
import { facingOf, Sightlines, sightlinesOf } from '../src/castle/sight';
import { isBuilt, type Storeys } from '../src/castle/storeys';
import type { Room } from '../src/floorplan/floorPlan';
import type { RecipeRequest } from '../src/recipe/recipe';
import { createRng } from '../src/rng';
import type { FloorPlan } from '../src/floorplan/floorPlan';

type Place = [x: number, y: number, z: number];
interface Looked { name: string; dressed: DressedCastle; sightlines: Sightlines; tree: MeshBVH; /** For each triangle: its room, or its mesh outside. */ owners: (string | MeshData)[] }

/** A castle on the plain, one over a river, one whose ground floor is over a gorge, and one of two rings with four gates. */
const RECIPES: [string, RecipeRequest, number][] = [
  ['the demo', DEMO_RECIPE, 12], ['over a river', { ...DEMO_RECIPE, siteKind: 'river' }, 5], ['over a gorge', { ...DEMO_RECIPE, siteKind: 'gorge' }, 6],
  ['two rings', { floors: 6, pathsToTopRoom: 4, otherDestinationRooms: 8, symmetry: 'eightfold', curtainWall: 'concentric' }, 1],
];
const castles: Looked[] = [];
// Each castle planned, dressed and made into what is looked through in hooks of its own, for all four in one took a
// quarter of a minute.
RECIPES.forEach(([name, recipe, seed], i) => {
  let [plan, dressed] = [] as unknown as [FloorPlan, DressedCastle];
  beforeAll(() => { plan = firstPlan(recipe, seed); });
  beforeAll(() => { dressed = dressCastle(plan); });
  beforeAll(() => {
    const all = [...[...dressed.rooms].flatMap(([owner, meshes]) => meshes.map((mesh) => ({ owner, mesh }))),
      // Plants are seen through between their leaves, and water is.
      ...dressed.outside.flat().filter(({ material }) => material !== 'Ledge plants' && material !== 'Water').map((mesh) => ({ owner: mesh, mesh }))];
    const positions = new Float32Array(all.reduce((sum, { mesh }) => sum + mesh.positions.length, 0));
    const index = new Uint32Array(all.reduce((sum, { mesh }) => sum + mesh.index.length, 0));
    const owners: Looked['owners'] = [];
    let [corners, count] = [0, 0];
    for (const { owner, mesh } of all) {
      positions.set(mesh.positions, corners * 3);
      mesh.index.forEach((i, k) => { index[count + k] = i + corners; });
      for (let i = 0; i < mesh.index.length; i += 3) owners.push(owner);
      corners += mesh.positions.length / 3;
      count += mesh.index.length;
    }
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3)).setIndex(new THREE.BufferAttribute(index, 1));
    castles[i] = { name, dressed, sightlines: sightlinesOf(dressed), tree: new MeshBVH(geometry, { indirect: true }), owners };
  });
});

/** Whether a line goes through a wall where there is no way: by a hair's breadth between two pieces of stone, as castle.test.ts allows for. */
function isThroughCrack(storeys: Storeys, from: Place, to: Place): boolean {
  const steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / 0.02);
  let before: { floor: number; cell: string | undefined } | undefined;
  for (let i = 0; i <= steps; i++) {
    const [x, y, z] = from.map((v, k) => v + ((to[k] - v) * i) / steps);
    const [floor, cell] = [Math.floor(z / 2) + 1, storeys.cellAt(x, y)];
    if (before && (cell !== before.cell || floor !== before.floor)) {
      const [here, there] = [storeys.at(before.floor, before.cell), storeys.at(floor, cell)];
      if (here !== there && (isBuilt(here) || isBuilt(there))) {
        if (floor !== before.floor) return true;
        const way = storeys.cells.get(before.cell!)!.sides.some((side) => { const stand = side.beyond === cell && storeys.standing(floor, before!.cell!, side); return stand && stand.kind === 'wall' && stand.opening; });
        if (!way) return true;
      }
    }
    before = { floor, cell };
  }
  return false;
}

/** Whether a line goes into the ground, which is not among the castle's own faces. Over a river or a gorge there is none. */
function isUnderGround(storeys: Storeys, from: Place, to: Place): boolean {
  if (to[2] > -0.05) return false;
  return Array.from({ length: 41 }, (_, i) => from.map((v, k) => v + ((to[k] - v) * i) / 41)).some(([x, y, z]) => z < -0.05 && !storeys.isOverChannel(storeys.cellAt(x, y)));
}

/** Places to stand all over a castle: in rooms, in courts, on walls and bridges, and before the gates. */
function placesIn({ dressed: { storeys } }: Looked, rng: () => number): { x: number; y: number; feet: number; room: Room | null }[] {
  const { rooms, gates } = storeys.plan;
  const within = rooms.filter(({ kind }) => !['stairTower', 'straightStair', 'stairwell'].includes(kind)).flatMap((room) => Array.from({ length: room.openToSky ? 2 : 1 }, () => {
    const [x, y] = storeys.cells.get(room.cells[Math.floor(rng() * room.cells.length)])!.centre;
    return { x: x + (rng() - 0.5) * 0.8, y: y + (rng() - 0.5) * 0.8, feet: (room.floor - 1) * 2, room };
  }));
  const before = gates.flatMap(({ edge: [p, q], inward: [ix, iy] }) => Array.from({ length: 12 }, () => {
    const [out, aside] = [2 + rng() * 40, (rng() - 0.5) * 30];
    return { x: (p[0] + q[0]) / 2 - ix * out - iy * aside, y: (p[1] + q[1]) / 2 - iy * out + ix * aside, feet: 0, room: null };
  }));
  // And on the banks of a river or a gorge, from where one looks along it under the castle.
  const banks = [...storeys.cells.values()].filter(({ id, sides }) => !storeys.isInside(id) && !storeys.isOverChannel(id) && sides.some(({ beyond }) => storeys.isOverChannel(beyond)))
    .map(({ id, sides, centre: [x, y] }) => {
      const { from, to } = sides.find(({ beyond }) => storeys.isOverChannel(beyond) && beyond !== id)!;
      return { x: x + ((from[0] + to[0]) / 2 - x) * 0.9, y: y + ((from[1] + to[1]) / 2 - y) * 0.9, feet: 0, room: null };
    });
  return [...banks, ...within.filter(({ x, y, room }) => storeys.at(room.floor, storeys.cellAt(x, y)) === room), ...before.filter(({ x, y }) => !storeys.isInside(storeys.cellAt(x, y)))];
}

/** The spot itself, which is far less to be in sight than all of the stone it is on. */
function extentAt({ x, y, z }: THREE.Vector3) {
  const maker = new ExtentMaker();
  maker.add(x, x, -z, -z, y, y);
  return maker.finish();
}

/** Looks many ways from many places, from up to `step` away from where it was worked out what is in sight, and names what is met but left out. */
function lookForGaps(castle: Looked, step: number, half: number, isOneWay = false) {
  const { dressed: { storeys }, sightlines, tree, owners } = castle;
  const rng = createRng(7);
  const ray = new THREE.Ray();
  let looks = 0;
  const missing: string[] = [];
  for (const [k, { x, y, feet, room }] of placesIn(castle, rng).entries()) {
    if (k % 2 !== half) {
      // The other half's own numbers, so that the two halves look just as one test of all of them would.
      for (let i = 0; i < 250 * 4 + (isOneWay ? 1 : 0); i++) rng();
      continue;
    }
    const facing = isOneWay ? facingOf({ yaw: rng() * 2 * Math.PI, pitch: 0 }, 0.8) : null;
    const sight = sightlines.from(x, y, feet, feet + 0.8, facing);
    for (let i = 0; i < 250; i++) {
      const up = rng() ** 2 * (rng() < 0.35 ? -1 : 1);
      const [turn, level, aside] = [facing ? facing.middle + (rng() * 2 - 1) * 0.8 : rng() * 2 * Math.PI, Math.sqrt(1 - up * up), rng() * 2 * Math.PI];
      const eye: Place = [x + step * Math.cos(aside), y + step * Math.sin(aside), feet + 0.8];
      // Nobody steps into a wall.
      if (step > 0 && isThroughCrack(storeys, [x, y, feet + 0.8], eye)) continue;
      ray.origin.set(eye[0], eye[2], -eye[1]);
      ray.direction.set(level * Math.cos(turn), up, -level * Math.sin(turn));
      const hit = tree.raycastFirst(ray, THREE.DoubleSide);
      // Faces are not drawn from behind.
      if (!hit || hit.face!.normal.dot(ray.direction) > 1e-4) continue;
      const met: Place = [hit.point.x, -hit.point.z, hit.point.y];
      if (isUnderGround(storeys, eye, met)) continue;
      looks++;
      const owner = owners[hit.faceIndex!];
      // A door in the open more than 18 off shows a dark sheet.
      if (typeof owner === 'string' ? (step > 0 && !isOneWay) || sight.rooms.has(owner) || (sight.outside && hit.distance > 17) : sight.outside && sightlines.outlook.sees(owner.extent!) && sightlines.outlook.sees(extentAt(hit.point))) continue;
      // The eye within a wall's own thickness.
      if (hit.distance < 0.7 || isThroughCrack(storeys, eye, met)) continue;
      missing.push(`${typeof owner === 'string' ? owner : `${owner.material} outside`} from ${room?.id ?? 'the land'}, ${eye.map((v) => v.toFixed(2)).join(' ')} to ${met.map((v) => v.toFixed(2)).join(' ')}`);
    }
  }
  return { looks, missing };
}

/** Each castle's places are looked from in two tests, for each to have a test's own 5 s. */
const HALVES = RECIPES.flatMap(([name], i) => [[name, 0, i], [name, 1, i]] as const);

describe('what the castle hides', () => {
  it.each(HALVES)('is never anything that a look really meets: %s, half %i of the places', (_, half, i) => {
    const { looks, missing } = lookForGaps(castles[i], 0, half);
    expect(looks).toBeGreaterThan(20_000);
    expect(missing).toEqual([]);
  });

  it.each(HALVES)('is nothing outside that comes into sight before the player looks again: %s, half %i of the places', (_, half, i) => {
    const { missing } = lookForGaps(castles[i], LOOK_AGAIN, half);
    expect(missing).toEqual([]);
  });

  it.each(HALVES)('is no door, lamp or piece of furniture that nothing stands before: %s, half %i of the places', (_, half, i) => {
    const { dressed, sightlines, tree } = castles[i];
    const pieces = [...propsOf(dressed).flatMap(({ props }) => props.pieces.map(({ room, at: [x, y, z] }) => ({ room, at: [x, y, z + 0.3] as const }))),
      // A chandelier hangs down from its place.
      ...dressed.lamps.map(({ room, kind, at: [x, y, z] }) => ({ room: room ?? OUTDOORS, at: [x, y, kind === 'Chandelier' ? z - 0.5 : z + 0.3] as const }))];
    const rng = createRng(5);
    const ray = new THREE.Ray();
    const missing: string[] = [];
    let [clear, hidden, indoors] = [0, 0, 0];
    const places = placesIn(castles[i], rng);
    const every = Math.ceil(places.length / 200);
    for (const [k, { x, y, feet, room }] of places.filter((_, k) => k % every === 0).entries()) {
      const turn = rng() * 2 * Math.PI;
      if (k % 2 !== half) continue;
      const sight = sightlines.from(x, y, feet);
      // From as far as the eye may go before it is all worked out again.
      const eye: Place = [x + LOOK_AGAIN * Math.cos(turn), y + LOOK_AGAIN * Math.sin(turn), feet + 0.8];
      if (isThroughCrack(dressed.storeys, [x, y, feet + 0.8], eye)) continue;
      ray.origin.set(eye[0], eye[2], -eye[1]);
      for (const { room: own, at: [px, py, z] } of pieces) {
        // Rooms are looked into from the open no further than this.
        const away = Math.hypot(px - x, py - y);
        if (away > 17 && own !== OUTDOORS) continue;
        const isSeen = own === OUTDOORS ? sight.outside && sightlines.outlook.seesBall(px, py, z, 0.01) : sight.rooms.has(own) && sight.seesInRoom(own, px, py, z, 0.01);
        if (isSeen) continue;
        hidden++;
        ray.direction.set(px, z, -py).sub(ray.origin);
        const distance = ray.direction.length();
        ray.direction.divideScalar(distance);
        if (tree.raycastFirst(ray, THREE.DoubleSide, 0, distance - 0.02) || isThroughCrack(dressed.storeys, eye, [px, py, z]) || isUnderGround(dressed.storeys, eye, [px, py, z])) continue;
        missing.push(`at ${[px, py, z].map((v) => v.toFixed(2)).join(' ')} in ${own} from ${room?.id ?? 'the land'}, ${eye.map((v) => v.toFixed(2)).join(' ')}`);
      }
      clear++;
      if (room && !room.openToSky) indoors++;
    }
    expect(missing).toEqual([]);
    expect(clear).toBeGreaterThan(50);
    expect(indoors).toBeGreaterThan(25);
    expect(hidden).toBeGreaterThan(5_000);
  });

  it.each(HALVES)('is never anything that a look really meets, when it is worked out only the way one faces: %s, half %i of the places', (_, half, i) => {
    const { looks, missing } = lookForGaps(castles[i], LOOK_AGAIN, half, true);
    expect(looks).toBeGreaterThan(20_000);
    expect(missing).toEqual([]);
  });

  it('is all that lies another way than the one it was asked for', () => {
    const [castle] = castles;
    // The garden's are as wide as the castle.
    const meshes = castle.dressed.outside.flat().map((mesh) => ({ extent: mesh.extent!, ball: ballOf(mesh.positions) })).filter(({ ball }) => ball[3] < 8);
    const { outlook } = castle.sightlines;
    const rng = createRng(11);
    let behind = 0;
    for (const { x, y, feet } of placesIn(castle, rng).filter((_, k) => k % 4 === 0)) {
      const facing = facingOf({ yaw: rng() * 2 * Math.PI, pitch: 0 }, 0.8)!;
      if (!castle.sightlines.from(x, y, feet, feet + 0.8, facing).outside) continue;
      for (const { extent, ball: [bx, , bz, radius] } of meshes) {
        const [px, py] = [bx - x, -bz - y];
        const away = Math.hypot(px, py);
        if (away < radius + 2) continue;
        const aside = Math.abs(Math.atan2(Math.sin(Math.atan2(py, px) - facing.middle), Math.cos(Math.atan2(py, px) - facing.middle)));
        // Squares of the map are 1.2 wide, and a thing counts for all of each that it is in.
        const own = Math.asin(Math.min(1, (radius + 2) / away));
        if (aside - own > facing.half) {
          behind++;
          expect(outlook.sees(extent)).toBe(false);
        }
      }
    }
    expect(behind).toBeGreaterThan(500);
  });

  it('is much of the outside, from its rooms, its walls and its courts', () => {
    const [castle] = castles;
    const { dressed: { outside, storeys }, sightlines } = castle;
    const shares = new Map<string, number[]>();
    for (const { x, y, feet, room } of placesIn(castle, createRng(3))) {
      const sight = sightlines.from(x, y, feet);
      if (!room || !sight.outside) continue;
      const [all, seen] = [outside.flat(), outside.flat().filter(({ extent }) => sightlines.outlook.sees(extent!))].map((meshes) => meshes.reduce((sum, { index }) => sum + index.length, 0));
      const key = room.openToSky ? room.kind : 'indoors';
      shares.set(key, [...(shares.get(key) ?? []), seen / all]);
    }
    const mean = (key: string) => shares.get(key)!.reduce((sum, one) => sum + one, 0) / shares.get(key)!.length;
    expect(mean('indoors')).toBeLessThan(0.55);
    expect(mean('wallWalk')).toBeLessThan(0.65);
    expect(mean('courtyard')).toBeLessThan(0.95);
    expect(storeys.highest * 2 + 8).toBeGreaterThan(Math.max(...outside.flat().map(({ positions }) => positions.reduce((most, v, i) => (i % 3 === 1 && v > most ? v : most), 0))));
  });

  let wood: Land;
  beforeAll(() => {
    const { ground } = buildLand(DEMO_RECIPE, 12, { plan: castles[0].dressed.storeys.plan });
    wood = makeLand(ground.terrain, ground.toPlan.elements);
  });

  it('is the wood beyond the walls, seen from a court, but for what stands higher', () => {
    const [{ dressed: { storeys }, sightlines }] = castles;
    const { trees, tilesAt } = wood;
    const court = storeys.plan.rooms.find(({ kind }) => kind === 'courtyard')!;
    const [x, y] = storeys.cells.get(court.cells[0])!.centre;
    const count = () => [trees.map(({ extent }) => extent), tilesAt].map((all) => all.filter((extent) => sightlines.outlook.sees(extent)).length / all.length);
    sightlines.from(x, y, 0);
    const fromCourt = count();
    const { edge: [p], inward } = storeys.plan.gate;
    sightlines.from(p[0] - inward[0] * 10, p[1] - inward[1] * 10, 0);
    const fromLand = count();
    // Before the gate the land on this side is all in sight.
    expect(fromCourt[0]).toBeLessThan(0.5);
    expect(fromLand[0]).toBeGreaterThan(fromCourt[0]);
    expect(fromLand[1]).toBeGreaterThan(fromCourt[1]);
  });
});

describe('an extent', () => {
  it('holds every corner of what it is of, on the map and off it', () => {
    const rng = createRng(1);
    const positions = Array.from({ length: 900 }, (_, i) => (rng() - 0.5) * (i % 3 === 1 ? 20 : 150));
    const { squares, heights, far } = extentOf(positions, positions.slice(0, 300).map((_, i) => i));
    for (let i = 0; i < 300; i++) {
      const [x, z, y] = [positions[i * 3], positions[i * 3 + 1], -positions[i * 3 + 2]];
      const square = Math.abs(x) < REACH && Math.abs(y) < REACH ? squares.indexOf(Math.floor((y + REACH) / 1.2) * 48 + Math.floor((x + REACH) / 1.2)) : -1;
      const isNear = square >= 0 && heights[square * 2] <= z && heights[square * 2 + 1] >= z;
      const isFar = Array.from({ length: far.length / 5 }, (_, k) => far.subarray(k * 5, k * 5 + 5)).some(([fx, fy, radius, low, high]) => Math.hypot(x - fx, y - fy) <= radius && low <= z && high >= z);
      expect(isNear || isFar).toBe(true);
    }
  });

  it('is empty of nothing, and nothing is not in sight', () => {
    const { sightlines } = castles[0];
    sightlines.from(0, 0, 0);
    expect(sightlines.outlook.sees(new ExtentMaker().finish())).toBe(false);
  });
});
