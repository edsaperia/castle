// The light on the castle's props, each lit as one.
import { OUTDOORS } from './doors';
import { AGAINST_WALLS, type Furnishings } from './furnish';
import type { MeshData } from './meshData';

/**
 * A corner in the middle of each piece's front, or over it if it lies on the floor, for each piece to be lit as one. The
 * light is read back, in the order of the pieces, once they have been lit.
 */
export function litProps({ models, pieces }: Furnishings): { lit: Map<string, MeshData[]>; open: MeshData[]; light(): Uint8Array } {
  const corners = pieces.map(({ at: [x, y, z], facing, model, room }): MeshData => {
    const { kind, length, door } = models[model];
    const isUpright = AGAINST_WALLS.has(kind) || room === OUTDOORS || door !== undefined;
    const [nx, ny] = [Math.cos(facing), Math.sin(facing)];
    return {
      material: 'Rough timber', index: new Uint32Array(0), uvs: new Float32Array(2), light: new Uint8Array(4),
      positions: Float32Array.of(x + (isUpright ? nx * 0.1 : 0), z + (isUpright ? length / 2 : 0.1), -(y + (isUpright ? ny * 0.1 : 0))),
      normals: isUpright ? Int8Array.of(Math.round(nx * 127), 0, Math.round(-ny * 127), 0) : Int8Array.of(0, 127, 0, 0),
    };
  });
  const lit = new Map<string, MeshData[]>();
  // What is in the open is shaded with the stone outside.
  const open = corners.filter((_, i) => pieces[i].room === OUTDOORS);
  pieces.forEach(({ room }, i) => { if (room !== OUTDOORS) lit.set(room, [...(lit.get(room) ?? []), corners[i]]); });
  return { lit, open, light: () => Uint8Array.from(corners.flatMap(({ light }) => [...light])) };
}
