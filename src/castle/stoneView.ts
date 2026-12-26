// The castle's stone, glass and iron, drawn: all of one material at once, with only the parts of it that are in sight.
import * as THREE from 'three';
import { createBatch, type Batch, type Stretch } from './batch';
import type { Extent } from './extents';
import { ballOf, type CastleMaterial, type MeshData } from './meshData';
import { castleGeometry } from './castleMaterials';

export interface StoneView {
  /** One for each material, by its name, or a few if they come from different threads. */
  readonly meshes: THREE.Mesh[];
  /** Draws what is in some rooms, and what `seesOutside` says of the outside. `sees` tells of each part by its room, or null, and the ball round it. */
  showFor(rooms: ReadonlySet<string>, eye: THREE.Vector3, sees: (room: string | null, ball: THREE.Sphere) => boolean, seesOutside: (extent: Extent) => boolean): void;
}

interface Part extends Stretch { room: string | null; ball: THREE.Sphere; extent: Extent | undefined; batch: number }

/** Meshes that share their corners' arrays, as `shareCorners` leaves them, are drawn at once. */
export function createStoneView(rooms: ReadonlyMap<string, readonly MeshData[]>, outside: readonly MeshData[], materialOf: (name: CastleMaterial) => THREE.Material): StoneView {
  const byRoom = new Map<string | null, Part[]>();
  const together = new Map<string, { data: MeshData; room: string | null }[]>();
  const buffers = new Map<ArrayBufferLike, number>();
  for (const { room, data } of [...[...rooms].flatMap(([room, meshes]) => meshes.map((data) => ({ room, data }))), ...outside.map((data) => ({ room: null, data }))]) {
    const { buffer } = data.positions;
    if (!buffers.has(buffer)) buffers.set(buffer, buffers.size);
    const key = `${data.material} ${buffers.get(buffer)}`;
    if (!together.has(key)) together.set(key, []);
    together.get(key)!.push({ data, room });
  }
  const batches = [...together.values()].map((all, batch): Batch => {
    const [{ data: { material, positions, normals, uvs, light } }] = all;
    const index = new Uint32Array(all.reduce((sum, { data }) => sum + data.index.length, 0));
    let from = 0;
    for (const { data, room } of all) {
      const first = data.positions.byteOffset / Float32Array.BYTES_PER_ELEMENT / 3;
      for (let i = 0; i < data.index.length; i++) index[from + i] = data.index[i] + first;
      const [x, y, z, radius] = data.ball ?? ballOf(data.positions);
      const part: Part = { room, ball: new THREE.Sphere(new THREE.Vector3(x, y, z), radius), extent: data.extent, batch, from, count: data.index.length };
      if (!byRoom.has(room)) byRoom.set(room, []);
      byRoom.get(room)!.push(part);
      from += data.index.length;
    }
    const whole = <Numbers extends Float32Array | Int8Array | Uint8Array>(numbers: Numbers) => new (numbers.constructor as new (buffer: ArrayBufferLike) => Numbers)(numbers.buffer);
    const isWhole = all.length > 1 || positions.byteOffset > 0;
    const shared = isWhole ? { positions: whole(positions), normals: whole(normals), uvs: whole(uvs), light: whole(light) } : { positions, normals, uvs, light };
    const { mesh, show } = createBatch(castleGeometry({ material, index, ...shared }), materialOf(material));
    const isGlass = material === 'Stained glass' || material === 'Stained glass from outside';
    // Glass lets the light through, and so does water.
    mesh.receiveShadow = !isGlass;
    mesh.castShadow = !isGlass && material !== 'Water';
    // After the ground, which shows through it.
    if (material === 'Water') mesh.renderOrder = 1;
    mesh.name = material;
    return { mesh, show };
  });

  return {
    meshes: batches.map(({ mesh }) => mesh),
    showFor(inSight, eye, sees, seesOutside) {
      const seen: { away: number; part: Part }[] = [];
      const add = (part: Part) => seen.push({ away: part.ball.distanceToPoint(eye), part });
      for (const room of inSight) for (const part of byRoom.get(room) ?? []) if (sees(room, part.ball)) add(part);
      for (const part of byRoom.get(null) ?? []) if (sees(null, part.ball) && (!part.extent || seesOutside(part.extent))) add(part);
      // The nearest first, for what is behind them then need not be painted.
      seen.sort((a, b) => a.away - b.away || a.part.from - b.part.from);
      const own = batches.map((): Part[] => []);
      for (const { part } of seen) own[part.batch].push(part);
      batches.forEach(({ show }, i) => show(own[i]));
    },
  };
}
