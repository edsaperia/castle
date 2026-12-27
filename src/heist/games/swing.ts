// The swing in a heist: along Bat's own way, from a room that it goes through or begins in, over the floor to further on.
import { hangOn } from '../../minigames/swing/course';
import { parFor } from '../../minigames/swing/swing';
import type { HeistGame } from './game';

export const swing: HeistGame = {
  name: 'swing',
  who: 'bat',
  isRough: true,
  harder: [[1], [2, 1], [3, 2, 1]],
  *place({ level, graph }, { round, seed, room, beat }) {
    if (!graph) return undefined;
    const { path } = beat.route;
    const from = path.findIndex((node) => graph.room[node] === room);
    if (from < 0) return undefined;
    const course = yield* hangOn(level, graph, path.slice(from), round, seed);
    return course && { par: parFor(course), task: 'Swing to the bell rope, and never touch the floor.', laid: course };
  },
};
