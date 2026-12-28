// The echo in a heist: along Bat's own way, from a room that it goes through or begins in, in the dark to further on.
import { layAcross } from '../../minigames/echo/course';
import { parFor } from '../../minigames/echo/echo';
import type { HeistGame } from './game';

export const echo: HeistGame = {
  name: 'echo',
  who: 'bat',
  isRough: true,
  harder: [[1], [2, 1], [3, 2, 1]],
  *place({ level, graph }, { round, seed, room, beat }) {
    if (!graph) return undefined;
    const { path } = beat.route;
    const from = path.findIndex((node) => graph.room[node] === room);
    if (from < 0) return undefined;
    const course = yield* layAcross(level, graph, path.slice(from), round, seed);
    return course && { par: parFor(course), task: 'Fly through the dark from memory, by one cry at a time.', laid: course };
  },
};
