// Mouse's own way in a heist: in at a mousehole of a room that her way goes through, and out in one that it comes to later.
import { findMaze, parFor } from '../../minigames/walls/maze';
import type { HeistGame } from './game';

export const walls: HeistGame = {
  name: 'walls',
  who: 'mouse',
  isRough: true,
  harder: [[1], [2, 1], [3, 2, 1]],
  *place({ dressed, level, graph }, { round, seed, room, beat }) {
    if (!graph) return undefined;
    // Out further on along her way, so that it is a way and not a detour.
    const rooms = beat.route.path.map((node) => graph.room[node]);
    const onward = [...new Set(rooms.slice(rooms.lastIndexOf(room) + 1))];
    if (!onward.length) return undefined;
    const maze = yield* findMaze({ dressed, level }, [room], onward, round, seed);
    return maze && { par: parFor(maze), task: 'Go through the walls, as Fox told it.', laid: maze };
  },
};
