// The jail can be walked to in the graph wherever the player can walk to it (docs/GUARDS.md): what stands on the middle of a room is gone round.
import { beforeAll, describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import { bothLevels, buildLand, buildStone, planFor, type Outdoors, type Planned, type Stone } from '../src/castle/createCastle';
import { openDungeon, withDungeonWays } from '../src/castle/dungeon';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins, findPathToAny, isBlocked, reachable, type NavGraph, type Solid } from '../src/guards/navigation';
import type { Level } from '../src/player/level';
import { openMeshLevel } from '../src/player/meshLevel';
import { placePlayer } from '../src/player/movement';
import { walkTo, type Waypoint } from './helpers/walkRoutes';

const cleared = (graph: NavGraph, level: Solid) => { while (!clearJoins(graph, level)(1000)); return graph; };

describe('a table on the middle of the only room on the way', () => {
  // Three cells in a row, each with a way to the next: the gate, a room, and the jail.
  const row = (jail?: NavGraph['jail']): NavGraph => ({
    x: [0, 0.85, 1.7, 2.55, 3.4], y: [0, 0, 0, 0, 0], height: [0, 0, 0, 0, 0], floor: [1, 1, 1, 1, 1], kind: ['cell', 'way', 'cell', 'way', 'cell'],
    cell: ['a', '', 'b', '', 'c'], room: ['gate', '', 'hall', '', 'jail'], roomKind: ['chamber', '', 'chamber', '', 'chamber'], next: [[1], [0, 2], [1, 3], [2, 4], [3]], ...(jail && { jail }),
  });
  /** A table so large, by its half sides. */
  const table = (wide: number, long: number): Solid => ({ nearest: (x, z, _, __, radius) => (Math.hypot(Math.max(0, Math.abs(x - 1.7) - wide), Math.max(0, Math.abs(z) - long)) < radius ? {} : undefined) });
  const jail = { gate: 0, places: [4] };

  it('cuts it, and is walked round where the jail is beyond it', () => {
    expect(reachable(cleared(row(), table(0.3, 0.3)), 0).has(4)).toBe(false);
    const graph = cleared(row(jail), table(0.3, 0.3));
    const path = findPathToAny(graph, 0, new Set([4]))!;
    expect(path.filter((id) => graph.kind[id] === 'round').length).toBeGreaterThan(0);
    path.slice(1).forEach((id, i) => expect(isBlocked(graph, table(0.3, 0.3), path[i], id)).toBe(false));
    // They are in the room they go through, which the directions name.
    for (const id of path) if (graph.kind[id] === 'round') expect([graph.room[id], graph.cell[id], graph.floor[id], graph.height[id]]).toEqual(['hall', 'b', 1, 0]);
  });
  it('is walked past, too, where the cell’s middle is free but shut in, as within a bed', () => {
    const bed: Solid = { nearest: (x, z, _, __, radius) => (Math.abs(Math.max(Math.abs(x - 1.7), Math.abs(z)) - 0.35) < radius + 0.05 ? {} : undefined) };
    expect(bed.nearest(1.7, 0, 0, 1, 0.135)).toBeUndefined();
    const graph = cleared(row(jail), bed);
    const path = findPathToAny(graph, 0, new Set([4]))!;
    expect(path).toBeDefined();
    expect(path).not.toContain(2);
    path.slice(1).forEach((id, i) => expect(isBlocked(graph, bed, path[i], id)).toBe(false));
  });
  it('is walked along, where a low wall stands on the places between the cells as well', () => {
    const wall: Solid = { nearest: (x, z, _, __, radius) => (Math.hypot(Math.max(0, 0.4 - x, x - 3), z) < radius + 0.03 ? {} : undefined) };
    const graph = cleared(row(jail), wall);
    const path = findPathToAny(graph, 0, new Set([4]))!;
    expect(path).toBeDefined();
    path.slice(1).forEach((id, i) => expect(isBlocked(graph, wall, path[i], id)).toBe(false));
    // And not where it goes on from wall to wall at its end.
    const shut: Solid = { nearest: (x, z, bottom, top, radius) => wall.nearest(x, z, bottom, top, radius) ?? (Math.abs(x - 2.5) < radius + 0.03 ? {} : undefined) };
    expect(reachable(cleared(row(jail), shut), 0).has(4)).toBe(false);
  });
  it('is walked round though there is another way, if that is by a doorway that is walled up', () => {
    const graph = row(jail);
    for (const [all, one] of [[graph.x, 1.7], [graph.y, 4], [graph.height, 0], [graph.floor, 1], [graph.kind, 'way'], [graph.cell, ''], [graph.room, ''], [graph.roomKind, '']] as [unknown[], unknown][]) all.push(one);
    graph.next.push([0, 4]);
    graph.next[0].push(5);
    graph.next[4].push(5);
    const path = findPathToAny(cleared({ ...graph, walled: 5 }, table(0.3, 0.3)), 0, new Set([4]));
    expect(path).toBeDefined();
    expect(path).not.toContain(5);
  });
  it('is no way at all where it goes from wall to wall, nor over a hole in the floor', () => {
    const wall = cleared(row(jail), table(0.3, 3));
    expect(reachable(wall, 0).has(4)).toBe(false);
    expect(wall.x).toHaveLength(5);
    const hole = { ...table(0.3, 0.3), surfaceBelow: (x: number, z: number) => (Math.abs(x - 1.7) < 0.7 && Math.abs(z) > 0.25 ? -2 : 0) };
    expect(reachable(cleared(row(jail), hole), 0).has(4)).toBe(false);
  });
  it('changes nothing where the jail can be got to as it is', () => {
    const [other, plain] = [row(jail), row()].map((graph): NavGraph => {
      // By another room, a good way from the table.
      for (const [all, one] of [[graph.x, 1.7], [graph.y, 4], [graph.height, 0], [graph.floor, 1], [graph.kind, 'cell'], [graph.cell, 'd'], [graph.room, 'court'], [graph.roomKind, 'courtyard']] as [unknown[], unknown][]) all.push(one);
      graph.next.push([0, 4]);
      graph.next[0].push(5);
      graph.next[4].push(5);
      return graph;
    });
    const { jail: _, ...graph } = cleared(other, table(0.3, 0.3));
    expect(graph).toEqual(cleared(plain, table(0.3, 0.3)));
    expect(graph.next[1]).toEqual([0]);
  });
});

// Goosemere 61's was shut by the plan, and not by what stands there: its stair down had its door behind the stair up a court's wall (underground.test.ts).
/** Those of the castles below whose way goes round something still: whatever a castle is asked for next makes another of its seeds. */
const wentRound: string[] = [];
describe.each([['bearbridge', 2], ['bearbridge', 12], ['bearbridge', 22], ['owlscar', 44], ['owlscar', 68], ['goosemere', 6], ['goosemere', 14], ['goosemere', 61], ['foxhall', 49]] as const)('%s, seed %i, whose jail was cut off', (id, seed) => {
  const recipe = settle(CASTLES.find((one) => one.id === id)!.recipe, seed);
  let [planned, stone, land, level, graph] = [] as unknown as [Planned, Stone, Outdoors, Level, NavGraph];
  beforeAll(() => { planned = planFor(recipe, seed, true); });
  beforeAll(() => { stone = buildStone(recipe, seed, planned); });
  beforeAll(() => { land = buildLand(recipe, seed, planned); });
  beforeAll(() => {
    const { places } = stone.dressed.dungeon!;
    level = withDungeonWays(bothLevels(openMeshLevel(stone.level), openMeshLevel(land.level)), places, openDungeon(places));
  });
  beforeAll(() => { graph = cleared(buildNavGraph(stone.dressed.storeys), level); });

  it('has a way there, which the player’s own movement walks, there and back, wherever it goes round something', () => {
    const { gate, places } = graph.jail!;
    const path = findPathToAny(graph, gate, new Set(places.filter((place) => graph.kind[place] === 'cell')))!;
    expect(path).toBeDefined();
    const at = (place: number): Waypoint => ({ at: [graph.x[place], graph.y[place]], height: NaN, name: `place ${place}` });
    // Whatever of it the graph had not before: over corners, or straight past.
    const before = buildNavGraph(stone.dressed.storeys);
    const isNew = path.map((place, i) => i > 0 && !before.next[path[i - 1]]?.includes(place));
    const rounds = path.flatMap((_, i) => (isNew[i] && !isNew[i - 1] ? [i] : []));
    if (rounds.length) wentRound.push(`${id} ${seed}`);
    for (const i of rounds) {
      let end = i;
      while (isNew[end + 1]) end++;
      const own = path.slice(i - 1, end + 1);
      for (const way of [own, [...own].reverse()]) {
        expect(() => walkTo(level, placePlayer(graph.x[way[0]], graph.height[way[0]] + 0.05, -graph.y[way[0]], 0), way.slice(1).map(at)), way.join()).not.toThrow();
      }
    }
  });
});

it('most of those castles still have something to go round: else others are to be found', () => {
  expect(wentRound.length, wentRound.join()).toBeGreaterThanOrEqual(3);
});
