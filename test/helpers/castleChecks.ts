import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { expect } from 'vitest';
import type { DressedCastle } from '../../src/castle/dressCastle';
import type { FloorPlan } from '../../src/floorplan/floorPlan';

/** Runs a check on each castle, and names the one that fails it. */
export function each<T extends { plan: FloorPlan }>(castles: readonly T[], check: (castle: T) => void) {
  expect(castles.length).toBeGreaterThan(0);
  for (const castle of castles) {
    try {
      check(castle);
    } catch (error) {
      (error as Error).message = `${JSON.stringify(castle.plan.recipe)}, seed ${castle.plan.seed}: ${(error as Error).message}`;
      throw error;
    }
  }
}

interface Faces { tree: MeshBVH; owners: string[] }
const known = new WeakMap<DressedCastle, Faces>();

/** Every triangle of a castle's stone, glass and iron, with the room it belongs to: made once for each castle, as it is slow. */
export function facesOf(dressed: DressedCastle): Faces {
  if (!known.has(dressed)) known.set(dressed, makeFaces(dressed));
  return known.get(dressed)!;
}
function makeFaces({ rooms, outside }: DressedCastle): Faces {
  const all = [...[...rooms].flatMap(([id, meshes]) => meshes.map((mesh) => ({ id, mesh }))), ...outside.flat().filter(({ material }) => material !== 'Ledge plants' && material !== 'Water' && material !== 'Flowers').map((mesh) => ({ id: 'outside', mesh }))];
  const positions = new Float32Array(all.reduce((sum, { mesh }) => sum + mesh.positions.length, 0));
  const index = new Uint32Array(all.reduce((sum, { mesh }) => sum + mesh.index.length, 0));
  const owners: string[] = [];
  let [corners, count] = [0, 0];
  for (const { id, mesh } of all) {
    positions.set(mesh.positions, corners * 3);
    mesh.index.forEach((i, k) => { index[count + k] = i + corners; });
    corners += mesh.positions.length / 3;
    count += mesh.index.length;
    for (let i = 0; i < mesh.index.length; i += 3) owners.push(id);
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3)).setIndex(new THREE.BufferAttribute(index, 1));
  return { tree: new MeshBVH(geometry, { indirect: true }), owners };
}

/** A castle with every other one of its rooms, to look round it in two tests. */
export const halfOf = <T extends { plan: FloorPlan }>(castle: T, half: 0 | 1): T => ({ ...castle, plan: { ...castle.plan, rooms: castle.plan.rooms.filter((_, i) => i % 2 === half) } });

/** Looks 60 ways from the middle of every cell of every room with a ceiling. What a look meets is placed in plan, with z up. */
export function look(castle: { plan: FloorPlan; dressed: DressedCastle }, visit: (from: { room: string; x: number; y: number; feet: number }, hit: { owner: string; isBack: boolean; at: readonly [number, number, number] } | null) => void) {
  const { tree, owners } = facesOf(castle.dressed);
  const ray = new THREE.Ray();
  const steps = new Set(castle.plan.stairs.flatMap(({ bottom, over }) => (over ?? []).map((cell) => `${bottom.floor} ${cell}`)));
  for (const room of castle.plan.rooms) {
    // On a stair the eye would be inside its steps.
    if (room.openToSky || room.kind === 'stairTower' || room.kind === 'straightStair') continue;
    // One storey of a stairwell in the open is thin air.
    if (room.kind === 'stairwell' && castle.plan.stairwells.some(({ isMagic, cells }) => isMagic && cells.includes(room.cells[0]))) continue;
    for (const id of room.cells) {
      if (steps.has(`${room.floor} ${id}`)) continue;
      const [x, y] = castle.dressed.storeys.cells.get(id)!.centre;
      const feet = (room.floor - 1) * 2;
      for (let i = 0; i < 60; i++) {
        const up = ((i + 0.5) / 60) * 2 - 1;
        const [level, turn] = [Math.sqrt(1 - up * up), i * 2.39996];
        ray.origin.set(x + 0.03, feet + 0.8, -y + 0.02);
        ray.direction.set(level * Math.cos(turn), up, level * Math.sin(turn));
        const hit = tree.raycastFirst(ray, THREE.DoubleSide);
        visit({ room: room.id, x: x + 0.03, y: y - 0.02, feet }, hit && { owner: owners[hit.faceIndex!], isBack: hit.face!.normal.dot(ray.direction) > 1e-4, at: [hit.point.x, -hit.point.z, hit.point.y] });
      }
    }
  }
}
