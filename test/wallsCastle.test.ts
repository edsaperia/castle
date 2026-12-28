import { beforeAll, describe, expect, it } from 'vitest';
import { wallsBehind } from '../src/castle/mouseholes';
import { pointKey } from '../src/castle/storeys';
import { walls as inHeist } from '../src/heist/games/walls';
import { placeRough } from '../src/heist/games';
import type { Beat, Plan } from '../src/heist/plan';
import { bootsBeside } from '../src/minigames/walls/inside';
import { turnsFrom, type Maze } from '../src/minigames/walls/maze';
import { metres } from '../src/scale';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

describe.each([6, 8])('the ways inside the walls of castle %i', (seed) => {
  let castle: HeistCastle;
  let beat: Beat;
  let maze: Maze;
  heistInHooks(seed, (own) => { castle = own; });
  beforeAll(() => {
    const search = placeRough(castle.plan, castle.plan, castle.dressed, castle.level, castle.names, { games: [inHeist], graph: castle.graph });
    let plan: Plan | undefined;
    while (!plan) { const { done, value } = search.next(); if (done) plan = value; }
    beat = plan.beats.find(({ game }) => game?.name === 'walls')!;
    maze = beat.game!.laid as Maze;
  });

  it('have no wall with a doorway in it', () => {
    const { storeys, mouseholes: { stopped } } = castle.dressed;
    const walls = wallsBehind(storeys, stopped, 1);
    expect(walls.walls.size).toBeGreaterThan(50);
    for (const { floor, edge: [p, q] } of storeys.plan.openings) if (floor === 1) expect(walls.walls.has([pointKey(p), pointKey(q)].sort().join(' '))).toBe(false);
  });

  it('are led into by at most one hole in a room, clear of what stands on its floor', () => {
    const { mouseholes: { holes }, furnishings: { models, pieces }, storeys } = castle.dressed;
    expect(new Set(holes.map(({ room }) => room)).size).toBe(holes.length);
    // In a sixth to a half of all the rooms that are indoors, and with somebody at home in some of them.
    const share = holes.length / storeys.plan.rooms.filter(({ openToSky }) => !openToSky).length;
    expect(share).toBeGreaterThan(1 / 6);
    expect(share).toBeLessThan(0.5);
    const home = holes.filter(({ isHome }) => isHome).length / holes.length;
    expect(home).toBeGreaterThan(0.35);
    expect(home).toBeLessThan(0.85);
    for (const { room, floor, at: [x, y], out } of holes) for (const { model, room: own, at } of pieces) {
      if (own !== room || at[2] - (floor - 1) * 2 > metres(0.6)) continue;
      const { width, length } = models[model];
      expect(Math.hypot(at[0] - x - out[0] * 0.12, at[1] - y - out[1] * 0.12)).toBeGreaterThan(Math.min(width, length) / 2);
    }
  });

  it('take Mouse from a room on her way to one further on, by the castle’s own walls', () => {
    expect([beat.who, beat.game!.isRough, maze.rooms[0]]).toEqual(['mouse', true, beat.game!.room]);
    const rooms = beat.route.path.map((node) => castle.graph.room[node]);
    expect(rooms.lastIndexOf(maze.rooms[1])).toBeGreaterThan(rooms.lastIndexOf(maze.rooms[0]));
    const { storeys, mouseholes: { stopped } } = castle.dressed;
    const { walls, at } = wallsBehind(storeys, stopped, maze.floor);
    const lines = [...walls.values()];
    for (const { from, to } of maze.beside) {
      const [p, q] = [maze.nodes[from].at, maze.nodes[to].at];
      // Both ends of each stretch are on one and the same wall.
      const isOn = ([x, y]: readonly [number, number], { from: a, to: b, long }: (typeof lines)[number]) => Math.abs(((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / long) < 1e-6 && ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / long ** 2 > -1e-6 && ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / long ** 2 < 1 + 1e-6;
      expect(lines.some((wall) => isOn(p, wall) && isOn(q, wall))).toBe(true);
    }
    expect(at.size).toBeGreaterThan(0);
  });

  it('can be told apart at every corner by one word, and are one tree', () => {
    expect(turnsFrom(maze, maze.way[0], maze.way[1]).length).toBeGreaterThanOrEqual(2);
    expect(maze.nodes.reduce((sum, { links }) => sum + links.length, 0) / 2).toBe(maze.nodes.length - 1);
  });

  it('have somebody going by outside, on the floor of a room beside them, or nobody', () => {
    const all = bootsBeside(maze, castle.level, 2);
    expect(new Set(all.map(({ between }) => between.join())).size).toBe(all.length);
    for (const [x, y] of all.flatMap(({ from, to }) => [from, to])) {
      expect(castle.level.surfaceBelow(x, -y, maze.base + 0.1, maze.base - 0.1)).toBeCloseTo(maze.base, 1);
      expect(castle.dressed.storeys.at(maze.floor, castle.dressed.storeys.cellAt(x, y)!)).toBeTypeOf('object');
    }
  });

  it('let her stand before both holes', () => {
    for (const { x, y, z } of [maze.begins, maze.ends]) {
      expect(castle.level.surfaceBelow(x, z, y + 0.1, y - 0.1)).toBeCloseTo(y, 3);
      expect(castle.level.nearest(x, z, y + metres(0.1), y + metres(1.1), metres(0.2))).toBeUndefined();
    }
  });
});
