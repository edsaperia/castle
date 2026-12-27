import { metres } from '../../src/scale';
import { SQUARE, type ClimbWall } from '../../src/minigames/climb/wall';

/** A bare, straight wall of plain numbers, 14 m wide with its walk 8 m up and battlements 60 cm over that. It faces the plan's south. */
export function flatWall(): ClimbWall {
  const [width, foot, walk] = [metres(14), 0, metres(8)];
  const rows = Math.round((walk + metres(1.5)) / SQUARE);
  const topAt = (u: number) => ({ u, v: walk + metres(0.6), arrival: { x: u, y: walk, z: -metres(1.2), yaw: 0 } });
  return {
    pieces: [{ start: 0, length: width, from: [0, 0], right: [1, 0], out: [0, -1] }],
    width, foot, air: metres(5.6), walk, goal: 'battlements', tops: [2, 4.5, 7, 9.5, 12].map((u) => topAt(metres(u))),
    proud: Array.from({ length: rows }, () => Array.from({ length: Math.round(width / SQUARE) }, () => 0)),
  };
}
