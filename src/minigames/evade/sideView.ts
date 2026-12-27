// The side somebody and a guard are best seen from: when they are held up by him, and when he is bonked.
import { facing } from '../../guards/senses';
import type { Level } from '../../player/level';
import { EYE_HEIGHT } from '../../player/measures';
import { metres } from '../../scale';

/** How far round them the camera may go, the best first, and the room it would like there. */
const SIDES = [1.25, -1.25, 0.8, -0.8, 2, -2, 0] as const;
const ROOM = metres(3);

/** The first side with room for the camera, or else the one with the most: how far round from behind them. */
export function roomiest(level: Level, { x, y, z, yaw }: { x: number; y: number; z: number; yaw: number }): number {
  const rooms = SIDES.map((side) => {
    const way = facing(yaw + side);
    return { side, room: level.cast?.(x, y + EYE_HEIGHT, z, -way.x, 0, -way.z, ROOM)?.distance ?? ROOM };
  });
  return rooms.reduce((best, one) => (one.room > best.room ? one : best)).side;
}
