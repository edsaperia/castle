import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { createBatch, joinStretches } from '../src/castle/batch';
import { DEMO_RECIPE, firstPlan, packShape, type PackedShape } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { shareCorners, type MeshData } from '../src/castle/meshData';
import { createStoneView } from '../src/castle/stoneView';

/** Draws a mesh as Three.js would, on a graphics chip that only writes down which corners it is asked for. */
function drawnBy(mesh: THREE.Mesh, isAtOnce: boolean): { corners: number[]; calls: number } {
  if (!mesh.visible) return { corners: [], calls: 0 };
  const index = mesh.geometry.index!.array;
  const corners: number[] = [];
  let calls = 0;
  const draw = (from: number, count: number) => { for (let i = 0; i < count; i++) corners.push(index[from + i]); };
  const { start, count } = mesh.geometry.drawRange;
  draw(start, Math.min(count, index.length - start));
  calls++;
  const gl = { TRIANGLES: 4, UNSIGNED_INT: 5125, drawElements(_: number, many: number, __: number, from: number) { calls++; draw(from / 4, many); } };
  const extension = { multiDrawElementsWEBGL(_: number, counts: Int32Array, __: number, ___: number, starts: Int32Array, ____: number, draws: number) { calls++; for (let i = 0; i < draws; i++) draw(starts[i] / 4, counts[i]); } };
  const renderer = { getContext: () => gl, extensions: { get: () => (isAtOnce ? extension : null) }, info: { update() {} } } as unknown as THREE.WebGLRenderer;
  mesh.onAfterRender(renderer, new THREE.Scene(), new THREE.Camera(), mesh.geometry, mesh.material as THREE.Material, null as unknown as THREE.Group);
  return { corners, calls };
}

describe('a batch', () => {
  const batchOf = (count: number) => createBatch(new THREE.BufferGeometry().setIndex(new THREE.Uint32BufferAttribute(Array.from({ length: count }, (_, i) => 1000 + i), 1)), new THREE.MeshBasicMaterial());

  it('joins stretches that follow on, in the order given, and leaves out empty ones', () => {
    expect(joinStretches([{ from: 6, count: 3 }, { from: 9, count: 3 }, { from: 0, count: 0 }, { from: 0, count: 3 }, { from: 3, count: 3 }]))
      .toEqual([{ from: 6, count: 6 }, { from: 0, count: 6 }]);
  });

  it.each([true, false])('draws the parts it is told to, once each, whether the browser can draw them at once or not: %s', (isAtOnce) => {
    const { mesh, show } = batchOf(30);
    expect(drawnBy(mesh, isAtOnce).corners).toHaveLength(30);
    show([{ from: 12, count: 3 }, { from: 0, count: 6 }, { from: 21, count: 3 }]);
    const { corners, calls } = drawnBy(mesh, isAtOnce);
    expect(corners).toEqual([1012, 1013, 1014, 1000, 1001, 1002, 1003, 1004, 1005, 1021, 1022, 1023]);
    expect(calls).toBe(isAtOnce ? 2 : 3);
    show([]);
    expect(mesh.visible).toBe(false);
    show([{ from: 3, count: 3 }]);
    expect(drawnBy(mesh, isAtOnce).corners).toEqual([1003, 1004, 1005]);
  });
});

describe('the castle’s stone', () => {
  let dressed: DressedCastle;
  let packed: PackedShape;
  beforeAll(() => {
    dressed = dressCastle(firstPlan(DEMO_RECIPE, 12));
    // As it comes from another thread.
    packed = structuredClone(packShape(dressed));
  }, 30_000);

  /** Each triangle as its corners' places, whatever order they are in. */
  const trianglesOf = (meshes: readonly MeshData[]) => meshes.flatMap(({ positions, index }) => Array.from({ length: index.length / 3 }, (_, t) => [0, 1, 2].map((k) => positions.subarray(index[t * 3 + k] * 3, index[t * 3 + k] * 3 + 3).join()).join(' ')));

  it('is the same with its corners in shared arrays, one array for each material', () => {
    const [plain, shared] = [dressed, packed.dressed].map(({ rooms, outside }) => [...[...rooms.values()].flat(), ...outside.flat()]);
    expect(shared).toHaveLength(plain.length);
    shared.forEach((mesh, i) => {
      for (const name of ['positions', 'normals', 'uvs', 'light', 'index'] as const) if (Buffer.compare(Buffer.from(mesh[name].slice().buffer), Buffer.from(plain[i][name].slice().buffer)) !== 0) throw new Error(`mesh ${i} has other ${name}`);
      expect(mesh.material).toBe(plain[i].material);
    });
    expect(new Set(shared.map(({ positions }) => positions.buffer)).size).toBe(new Set(plain.map(({ material }) => material)).size);
  });

  it('has a ball round each of its meshes', () => {
    const [mesh] = shareCorners([{ ...dressed.outside.flat()[0] }]);
    const [x, y, z, radius] = mesh.ball!;
    for (let i = 0; i < mesh.positions.length; i += 3) expect(Math.hypot(mesh.positions[i] - x, mesh.positions[i + 1] - y, mesh.positions[i + 2] - z)).toBeLessThan(radius + 1e-4);
  });

  it('is drawn in one mesh for each material: just what is asked for, each triangle once, the nearest first', () => {
    const { rooms, outside } = packed.dressed;
    const view = createStoneView(rooms, outside.flat(), () => new THREE.MeshBasicMaterial());
    expect(view.meshes).toHaveLength(new Set([...[...rooms.values()].flat(), ...outside.flat()].map(({ material }) => material)).size);
    const some = new Set([...rooms.keys()].filter((_, i) => i % 40 === 0));
    const isIn = ({ center }: THREE.Sphere) => center.x > 0;
    const seen = outside.flat().filter((_, i) => i % 3 === 0);
    const extents = new Set(seen.map(({ extent }) => extent));
    view.showFor(some, new THREE.Vector3(5, 1, 5), (room, ball) => room !== null || isIn(ball), (extent) => extents.has(extent));
    const drawn = view.meshes.flatMap((mesh) => {
      const { corners } = drawnBy(mesh, true);
      const { array } = mesh.geometry.getAttribute('position');
      return Array.from({ length: corners.length / 3 }, (_, t) => [0, 1, 2].map((k) => (array as Float32Array).subarray(corners[t * 3 + k] * 3, corners[t * 3 + k] * 3 + 3).join()).join(' '));
    });
    const wanted = trianglesOf([...[...some].flatMap((room) => rooms.get(room)!), ...seen.filter(({ ball }) => ball![0] > 0)]);
    expect(wanted.length).toBeGreaterThan(5000);
    expect(drawn.sort()).toEqual(wanted.sort());
  });
});
