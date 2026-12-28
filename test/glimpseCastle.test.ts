// Mouse's way through the walls to what she is to take, in castles that have one: led past a crack that it is seen by.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { wallsBehind } from '../src/castle/mouseholes';
import { placeRough } from '../src/heist/games';
import { walls } from '../src/heist/games/walls';
import type { Beat, Plan } from '../src/heist/plan';
import type { Maze } from '../src/minigames/walls/maze';
import { GLIMPSE } from '../src/minigames/walls/measures';
import { isGreatPrize } from '../src/play/carry';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

describe.each([['belfry-crag', 2], [undefined, 6]] as const)('the look at what she is here for, in %s %i', (id, seed) => {
  let castle: HeistCastle;
  let beat: Beat;
  let maze: Maze;
  heistInHooks(seed, (own) => { castle = own; }, id && castleNamed(id)!.recipe);
  beforeAll(() => {
    const search = placeRough(castle.plan, castle.plan, castle.dressed, castle.level, castle.names, { games: [walls], graph: castle.graph });
    let plan: Plan | undefined;
    while (!plan) { const { done, value } = search.next(); if (done) plan = value; }
    beat = plan.beats.find(({ game }) => game?.name === 'walls')!;
    maze = beat.game!.laid as Maze;
  });

  it('is of the great prize, on the way to it, which she comes out beside', () => {
    expect(isGreatPrize(beat.item!.kind)).toBe(true);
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
