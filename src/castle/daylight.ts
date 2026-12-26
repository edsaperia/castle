// The sky's soft light indoors, worked out once for every corner of every room when the castle is made, so that drawing
// it costs nothing however many windows there are.
import type { MeshData, Place } from './meshData';

/** Somewhere the sky shows: a window, or a way out. Places are in plan coordinates. */
export interface DaylightSource {
  at: Place;
  /** The level way into the room, of length 1. */
  inward: readonly [number, number];
  area: number;
}

/** What still gets to the darkest corner, as a share of the sky's light outside. */
const DARKEST = 0.22;
const STRENGTH = 1.6;

export function bakeDaylight(rooms: ReadonlyMap<string, readonly MeshData[]>, sources: ReadonlyMap<string, readonly DaylightSource[]>): void {
  for (const [room, meshes] of rooms) {
    const own = sources.get(room) ?? [];
    for (const { material, positions, normals, light } of meshes) {
      for (let i = 0; i < positions.length / 3; i++) {
        const [x, y, z] = [positions[i * 3], -positions[i * 3 + 2], positions[i * 3 + 1]];
        const [nx, ny, nz] = [normals[i * 4] / 127, -normals[i * 4 + 2] / 127, normals[i * 4 + 1] / 127];
        let sum = material === 'Window glass' ? 1 : DARKEST;
        for (const { at, inward, area } of own) {
          const [dx, dy, dz] = [at[0] - x, at[1] - y, at[2] - z];
          const square = dx * dx + dy * dy + dz * dz + 0.15;
          const distance = Math.sqrt(square);
          // How squarely the face looks at the window, and the window at the face; stone all round throws some light back.
          const facing = Math.max(0, (dx * nx + dy * ny + dz * nz) / distance) * 0.8 + 0.2;
          const shining = Math.max(0, -(dx * inward[0] + dy * inward[1]) / distance) * 0.8 + 0.2;
          sum += (STRENGTH * area * facing * shining) / (square + area);
        }
        light[i * 4 + 3] = Math.round(255 * Math.min(1, sum));
      }
    }
  }
}
