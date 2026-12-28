// Mouse's own way in a heist: in at a mousehole of a room that her way goes through, and out in one that it comes to later.
import { findMaze, parFor } from '../../minigames/walls/maze';
import type { DressedCastle } from '../../castle/dressCastle';
import type { Thing } from '../../minigames/walls/glimpse';
import { LOOT } from '../loot';
import type { PlanItem } from '../plan';
import type { HeistGame } from './game';

/** What the heist is about stands in the top room, whatever it is. */
const thingOf = ({ plan }: DressedCastle, { kind, at }: PlanItem, room: string, isNext: boolean): Thing => ({
  name: LOOT[kind]?.name ?? kind.toLowerCase(), room, at, ...(isNext && { isNext }), ...(plan.rooms.some(({ id, kind: sort }) => id === room && sort === 'topRoom') && { isGreat: true }),
});

export const walls: HeistGame = {
  name: 'walls',
  who: 'mouse',
  isRough: true,
  goesBy: 'crawled',
  hasBetter: true,
  harder: [[1], [2, 1], [3, 2, 1]],
  *place({ dressed, level, graph }, { round, seed, room, beat, along, beats = [] }) {
    if (!graph) return undefined;
    // Dog can wait by the way only if she is in the castle by then, and free: a scene of hers has come before.
    const here = beats.findIndex(({ route }) => route === beat.route);
    const hasDog = beats.slice(0, Math.max(0, here)).some(({ who }) => who === 'dachshund');
    const things = here < 0 ? [] : beats.slice(here).flatMap(({ item, where }, i) => (item ? [thingOf(dressed, item, where.room, i === 0)] : []));
    if (along) {
      // In and out by the holes that were made for it, and by no others.
      const { walls: inside = [], from: { floor } } = along.passage;
      const holes = dressed.mouseholes.holes.filter((hole) => hole.floor === floor && [along.from, along.to].includes(hole.room) && [inside[0], inside.at(-1)].includes(hole.wall));
      const own = yield* findMaze({ dressed: { ...dressed, mouseholes: { ...dressed.mouseholes, holes } }, level }, [along.from], [along.to], round, seed, things);
      return own && { par: parFor(own), ...(own.glimpse && { isWorthMore: true }), task: 'Go through the walls, as Fox told it.', laid: { ...own, hasDog } };
    }
    // Out further on along her way, so that it is a way and not a detour.
    const rooms = beat.route.path.map((node) => graph.room[node]);
    const onward = [...new Set(rooms.slice(rooms.lastIndexOf(room) + 1))];
    if (!onward.length) return undefined;
    const maze = yield* findMaze({ dressed, level }, [room], onward, round, seed, things);
    return maze && { par: parFor(maze), ...(maze.glimpse && { isWorthMore: true }), task: 'Go through the walls, as Fox told it.', laid: { ...maze, hasDog } };
  },
};
