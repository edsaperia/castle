// Mouse's way through the walls to what she is to take, in castles that have one: led past a crack that it is seen by.
import { beforeAll, describe, expect, it } from 'vitest';
import { wallsBehind } from '../src/castle/mouseholes';
import { placeRough } from '../src/heist/games';
import { walls } from '../src/heist/games/walls';
import type { Beat, Plan } from '../src/heist/plan';
import type { Maze } from '../src/minigames/walls/maze';
import { GLIMPSE } from '../src/minigames/walls/measures';
import { firstHeistInHooks, type HeistCastle } from './helpers/heistCastles';

/** The first two heists where she is led past what she is to take, the great thing of its castle. */
interface Seen { castle: HeistCastle; beat: Beat; maze: Maze }
const seen: Seen[] = [];
firstHeistInHooks<Seen>({ what: 'a way inside the walls past the great thing she is here for', least: 2, among: 45, has: (castle) => {
  const search = placeRough(castle.plan, castle.plan, castle.dressed, castle.level, castle.names, { games: [walls], graph: castle.graph });
  let plan: Plan | undefined;
  while (!plan) { const { done, value } = search.next(); if (done) plan = value; }
  const beat = plan.beats.find(({ game }) => game?.name === 'walls');
  const maze = beat?.game!.laid as Maze | undefined;
  return beat && maze?.glimpse?.thing.isGreat && maze.glimpse.thing.isNext ? { castle, beat, maze } : undefined;
} }, (_, __, all) => { seen.push(...all); });

describe.each([0, 1])('the look at what she is here for, in heist %i of those that have one', (which) => {
  let { castle, beat, maze } = {} as Seen;
  beforeAll(() => { ({ castle, beat, maze } = seen[which]); });

  it('is of the great thing, on the way to it, which she comes out beside', () => {
    expect(maze.glimpse!.thing).toMatchObject({ room: beat.where.room, at: beat.item!.at, isGreat: true, isNext: true });
    expect(maze.rooms[1]).toBe(beat.where.room);
  });

  it('is by a crack in a wall of that room, 2 to 11 m from it, on a stretch that she goes along', () => {
    const { at: [x, y], into: [ix, iy], thing: { at }, between } = maze.glimpse!;
    const far = Math.hypot(at.x - x, at.z + y);
    expect(far).toBeGreaterThan(GLIMPSE.nearest);
    expect(far).toBeLessThan(GLIMPSE.far);
    // The thing is on the room's side of the wall.
    expect((at.x - x) * ix + (-at.z - y) * iy).toBeLessThan(0);
    expect(maze.way.indexOf(between[1])).toBe(maze.way.indexOf(between[0]) + 1);
  });

  it('has a hole at each end, one to a room, in a wall that is whole', () => {
    const { mouseholes: { holes, stopped }, storeys } = castle.dressed;
    const { walls: whole } = wallsBehind(storeys, stopped, maze.floor);
    for (const room of maze.rooms) {
      const [hole, ...others] = holes.filter((one) => one.room === room);
      expect(others).toEqual([]);
      expect(whole.has(hole.wall)).toBe(true);
    }
  });
});
