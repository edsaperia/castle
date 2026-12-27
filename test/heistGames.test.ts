import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { withGames } from '../src/heist/games';
import { findOpeningClimb } from '../src/heist/openingClimb';
import type { Plan } from '../src/heist/plan';
import { nameRooms, type NamedRoom } from '../src/heist/places';
import { rangeIn } from '../src/minigames/shot/place';
import { parOf } from '../src/minigames/shot/shot';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';

describe('the minigames in a heist', () => {
  let [dressed, level, graph, names, told, plan] = [] as unknown as [DressedCastle, Level, NavGraph, Map<string, NamedRoom>, Plan, Plan];
  beforeAll(() => {
    dressed = dressCastle(planFor(settle({}, 21), 21, true).plan);
    level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]);
    graph = buildNavGraph(dressed.storeys);
    while (!clearJoins(graph, level)(1000));
    names = nameRooms(dressed);
    told = planFromAnswer(dressed, graph, level)!.plan;
    plan = withGames(told, dressed, level, names);
  }, 60_000);

  it('are one in each round of this castle, each in a room that its beat goes through or ends in', () => {
    const games = plan.beats.filter(({ game }) => game);
    expect(games.map(({ round }) => round)).toEqual([1, 2, 3]);
    for (const { game, route, where } of games) expect([...route.through, where.room]).toContain(game!.room);
    expect(new Set(games.map(({ game }) => game!.room)).size).toBe(3);
  });

  it('give their beats their own time as well, and change nothing else', () => {
    plan.beats.forEach((beat, i) => {
      const { game, target, words, ...rest } = beat;
      const { target: before, words: said, ...own } = told.beats[i];
      expect(rest).toEqual(own);
      const range = game && rangeIn(dressed.storeys, level, game.round, game.seed, game.room)!;
      expect(target - before).toBe(range ? parOf(range) : 0);
      expect(words.startsWith(said)).toBe(true);
      expect(words.length > said.length).toBe(game !== undefined);
    });
    expect(checkPlan(plan, dressed, graph, level)).toEqual([]);
  });

  it('are never two in a round, nor two in a room, though every beat goes through every room that has a place for one', () => {
    const rooms = plan.beats.flatMap(({ game }) => (game ? [game.room] : []));
    const crowded = { ...told, beats: told.beats.map((beat) => ({ ...beat, route: { ...beat.route, through: rooms } })) };
    const games = withGames(crowded, dressed, level, names).beats.filter(({ game }) => game);
    expect(games.map(({ round }) => round)).toEqual([1, 2, 3]);
    expect(new Set(games.map(({ game }) => game!.room)).size).toBe(3);
  });

  it('are the same again for the same plan', () => expect(withGames(told, dressed, level, names)).toEqual(plan));

  it('are left out of a plan that has no rounds', () => {
    const bare = { ...told, beats: told.beats.map(({ round: _, ...beat }) => beat) };
    expect(withGames(bare, dressed, level, names)).toEqual(bare);
  });

  describe('the climb it opens with', () => {
    const search = () => {
      const looking = findOpeningClimb({ dressed, level }, graph, told.starts!.find(({ who }) => who === 'fox'), 1, 21);
      for (;;) {
        const { done, value } = looking.next();
        if (done) return value!;
      }
    };
    it('comes in at the open window, where the plan has the fox start, and it can walk on from there to its first beat', () => {
      const { climb, route } = search();
      const first = told.beats.find(({ who }) => who === 'fox')!;
      expect(graph.room[route.path.at(-1)!]).toBe(first.where.room);
      const { x, y, z } = climb.top.arrival;
      const [node] = route.path;
      expect(Math.hypot(graph.x[node] - x, graph.y[node] + z)).toBeLessThan(1);
      expect(Math.abs(graph.height[node] - y)).toBeLessThan(0.4);
      expect(climb.wall.goal).toBe('window');
      expect(node).toBe(told.starts![0].node);
      expect(route.length).toBeCloseTo(first.route.length);
    });
    it('is the same again', () => expect(search().climb.holds).toEqual(search().climb.holds));
  });
});
