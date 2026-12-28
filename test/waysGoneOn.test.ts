// Ways that are gone on along from somewhere else than they were planned from (src/heist/route.ts, `comeTo`): what goes by a passage still does.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { withLinks } from '../src/heist/links';
import { clearOf, marksOf, nameRooms } from '../src/heist/places';
import type { Plan, PlanRoute } from '../src/heist/plan';
import { comeTo } from '../src/heist/route';
import { withScenes } from '../src/heist/watches';
import { createMeshLevel } from '../src/player/meshLevel';
import type { Level } from '../src/player/level';
import { firstCastle } from './helpers/firstCastle';

describe('a way come to from somewhere else', () => {
  const places = Array.from({ length: 12 }, (_, i) => i);
  const graph = { x: places, y: places.map(() => 0), height: places.map(() => 0), floor: places.map(() => 1), room: places.map((i) => `r${i >> 1}`), next: places.map(() => []) } as unknown as NavGraph;
  const route: PlanRoute = { path: [3, 4, 5, 6, 7], length: 4, through: ['r2'], stretches: [{ kind: 'walked', from: 0, to: 1 }, { kind: 'crawled', passage: 'crawl', from: 1, to: 3 }, { kind: 'walked', from: 3, to: 4 }] };
  it('goes by the same passage, further along', () => {
    expect(comeTo(graph, [1, 2, 3], route)).toEqual({ path: [1, 2, 3, 4, 5, 6, 7], length: 6, through: ['r1', 'r2'], stretches: [{ kind: 'walked', from: 0, to: 3 }, { kind: 'crawled', passage: 'crawl', from: 3, to: 5 }, { kind: 'walked', from: 5, to: 6 }] });
  });
  it('begins or ends with it where the way does', () => {
    expect(comeTo(graph, [4], { ...route, path: [3, 4, 5, 6], stretches: route.stretches!.slice(0, 2) }, 1).stretches).toEqual([{ kind: 'crawled', passage: 'crawl', from: 0, to: 2 }]);
  });
  it('has none left once that is behind, nor where it had none', () => {
    expect(comeTo(graph, [9, 7], route, 4)).toEqual({ path: [9, 7], length: 2, through: [] });
    expect(comeTo(graph, [2, 3], { path: [3, 4], length: 1, through: [] }).stretches).toBeUndefined();
  });
});

describe('Mouse, sent somewhere first by a link, in the first castle of Goosemere where that is so', () => {
  let dressed: DressedCastle, graph: NavGraph, level: Level, plan: Plan;
  const crawls = ({ beats }: Plan) => beats.flatMap(({ route: { stretches = [] } }, i) => stretches.flatMap(({ kind, passage, to, from }) => (kind === 'crawled' ? [{ i, passage, long: to - from }] : [])));
  beforeAll(() => {
    firstCastle('goosemere', { ownWays: 1 }, (one) => {
      if (!one.critical!.ways.some((way) => way.given && way.stretches?.some(({ kind }) => kind === 'crawled'))) return false;
      dressed = dressCastle(one);
      graph = buildNavGraph(dressed.storeys);
      level = createMeshLevel(castleSolids(dressed));
      while (!clearJoins(graph, level)(1000));
      const told = planFromAnswer(dressed, graph, level)!.plan;
      const names = nameRooms(dressed);
      plan = withLinks(told, { graph, storeys: dressed.storeys, names, marks: marksOf(dressed, told.signs) }, dressed.doors, clearOf(dressed));
      // Her way with the crawl comes at the end of a longer one.
      const own = told.beats[crawls(told)[0]?.i]?.route.path;
      return own !== undefined && plan.beats.some(({ who, route: { path } }) => who === 'mouse' && path.length > own.length && own.every((id, k) => path[path.length - own.length + k] === id));
    });
  }, 60_000);

  it('still crawls, by a way that holds, and plays it', () => {
    expect(crawls(plan).length).toBeGreaterThan(0);
    expect(checkPlan(plan, dressed, graph, level).filter((fault) => /broken/.test(fault))).toEqual([]);
    const played = withScenes(plan, dressed, level, nameRooms(dressed), graph);
    expect(checkPlan(played, dressed, graph, level).filter((fault) => /broken/.test(fault))).toEqual([]);
    for (const { i } of crawls(played)) expect(played.beats[i].game?.name).toBe('walls');
  });
});
