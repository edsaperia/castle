// Mouse's ways inside the walls, as passages that a heist can ask for (docs/WAYS.md, `crawled`): found on the plan, dressed for, and played.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { crawlsInside, crawlsOf } from '../src/castle/crawled';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { hollowWalls } from '../src/castle/insideWalls';
import { wallsBehind } from '../src/castle/mouseholes';
import { Storeys } from '../src/castle/storeys';
import { settle } from '../src/castle/wish';
import type { FloorPlan, Passage } from '../src/floorplan/floorPlan';
import { buildNavGraph, type NavGraph } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { placeRough } from '../src/heist/games';
import type { HeistGame } from '../src/heist/games/game';
import { placeOwnWays } from '../src/heist/ownWays';
import { nameRooms } from '../src/heist/places';
import type { Plan } from '../src/heist/plan';
import { withScenes } from '../src/heist/watches';
import { heistRecipe } from '../src/heist/writeAsk';
import type { Maze } from '../src/minigames/walls/maze';
import { createMeshLevel } from '../src/player/meshLevel';
import type { Level } from '../src/player/level';
import { firstCastle } from './helpers/firstCastle';

const all = (placing: ReturnType<typeof placeOwnWays>): Plan => { for (;;) { const { done, value } = placing.next(); if (done) return value; } };
const askOf = (ownWays: number) => heistRecipe(settle({ ...castleNamed('goosemere')!.recipe, ownWays }, 1), 1).criticalRoute!;

describe('the ask for ways of their own', () => {
  it('has Mouse crawl and Dog break through on any way of theirs but one to the cloister, which has the water to turn and its guard to pass, and is the same ask otherwise, with Fox’s ledges as in any', () => {
    const { stops, ways } = askOf(1);
    const whose = ({ from }: { from: string }) => stops.find(({ id }) => id === from)!.who;
    const isToCloister = ({ to }: { to: string }) => stops.find(({ id }) => id === to)!.purpose === 'cloister';
    expect(ways.some(isToCloister)).toBe(true);
    for (const [who, kind] of [['mouse', 'crawled'], ['dachshund', 'forced']]) {
      expect(ways.filter((way) => whose(way) === who).length).toBeGreaterThan(0);
      for (const way of ways) if (whose(way) === who) expect(way.kinds).toEqual(isToCloister(way) ? undefined : [kind]);
    }
    const isTheirs = (way: { from: string }) => whose(way) === 'mouse' || whose(way) === 'dachshund';
    expect({ ...askOf(1), ways: ways.map(({ kinds, ...way }) => (isTheirs(way) ? way : { ...way, ...(kinds && { kinds }) })) }).toEqual(askOf(0));
  });
});

describe.each(['goosemere', 'bearbridge', 'owlscar', 'foxhall'])('a way inside the walls of %s, in its first castle where one can be played', (id) => {
  let made: FloorPlan, dressed: DressedCastle, graph: NavGraph, level: Level, plan: Plan, own: Plan, passage: Passage;
  beforeAll(() => {
    made = firstCastle(id, { ownWays: 1 }, (one) => {
      if (!one.critical!.ways.some((way) => way.given && way.stretches)) return false;
      dressed = dressCastle(one);
      graph = buildNavGraph(dressed.storeys);
      level = createMeshLevel(castleSolids(dressed));
      plan = planFromAnswer(dressed, graph, level)!.plan;
      own = all(placeOwnWays(plan, dressed, level, nameRooms(dressed), graph));
      return own.beats.some(({ game }) => game?.name === 'walls');
    });
    const taken = own.beats.find(({ game }) => game?.name === 'walls')!.route.stretches!.find((one) => one.passage)!.passage;
    passage = made.passages!.find((one) => one.id === taken)!;
  }, 60_000);

  it('is 7 to 28 m long, between two rooms with no door from one to the other, and each wall meets the next', () => {
    const storeys = new Storeys(made);
    const { walls } = hollowWalls(storeys, passage.from.floor);
    const long = passage.line.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - passage.line[i][0], y - passage.line[i][1]), 0);
    expect(long).toBeGreaterThanOrEqual(3.5);
    expect(long).toBeLessThanOrEqual(14.001);
    const joined = made.openings.some(({ floor, between }) => floor === passage.from.floor && [passage.from.room, passage.to.room].every((room) => between.some((cell) => { const own = storeys.at(floor, cell); return typeof own === 'object' && own.id === room; })));
    expect(joined).toBe(false);
    passage.walls!.forEach((key, i) => {
      expect(walls.has(key)).toBe(true);
      if (i > 0) expect(key.split(' ').some((corner) => passage.walls![i - 1].split(' ').includes(corner))).toBe(true);
    });
  });

  it('is left whole by the dressing, with a mousehole at each end', () => {
    const { mouseholes: { holes, stopped }, storeys } = dressed;
    const { walls } = wallsBehind(storeys, stopped, passage.from.floor);
    expect(passage.walls!.filter((key) => !walls.has(key))).toEqual([]);
    for (const { room, wall } of crawlsOf(storeys).ends) expect(holes.filter((hole) => hole.room === room && hole.wall === wall)).toHaveLength(1);
  });

  it('is played from the one hole to the other, on Mouse’s way, and the plan is still one that holds', () => {
    const beat = own.beats.find(({ game }) => game?.name === 'walls')!;
    const { rooms } = beat.game!.laid as Maze;
    expect(beat.who).toBe('mouse');
    expect([...rooms].sort()).toEqual([passage.from.room, passage.to.room].sort());
    const [{ from, to }] = beat.route.stretches!.filter((one) => one.passage);
    expect([from, to].map((at) => graph.room[beat.route.path[at]])).toEqual(rooms);
    expect(beat.stages.some(({ words }) => /\bcrawl in at the mousehole/i.test(words))).toBe(true);
    expect(checkPlan(own, dressed, graph, level)).toEqual([]);
    expect(own.beats.filter(({ game }) => game?.name === 'walls')).toHaveLength(1);
  });

  it('is walked after all, and told so, where no minigame can be played there', () => {
    const walked = all(placeOwnWays(plan, dressed, level, nameRooms(dressed), graph, []));
    expect(walked.beats.filter(({ route }) => route.stretches)).toEqual([]);
    expect(walked.beats.flatMap(({ stages, words }) => [words, ...stages.map((stage) => stage.words)]).filter((words) => /mousehole/i.test(words))).toEqual([]);
    expect(checkPlan(walked, dressed, graph, level)).toEqual([]);
    expect(walked.beats.map(({ where }) => where)).toEqual(plan.beats.map(({ where }) => where));
  });

  it('is left alone once it has its minigame, as Fox’s ledge round a barred door has', () => {
    expect(all(placeOwnWays(own, dressed, level, nameRooms(dressed), graph, [])).beats).toEqual(own.beats);
  });

  it('is not taken for another minigame, though there were no other place for that', () => {
    const { route } = own.beats.find(({ game }) => game?.name === 'walls')!;
    const greedy: HeistGame = { name: 'box', who: 'mouse', isRough: true, harder: [[1]], *place(_, { beat }) { return beat.route === route ? { par: 1, task: 'Never.' } : undefined; } };
    const placing = placeRough(own, own, dressed, level, nameRooms(dressed), { games: [greedy], graph });
    let step = placing.next();
    while (!step.done) step = placing.next();
    expect(step.value.beats.map(({ game }) => game?.name)).toEqual(own.beats.map(({ game }) => game?.name));
  });

  it('keeps its minigame when all the others have been placed', () => {
    const { beats } = withScenes(plan, dressed, level, nameRooms(dressed), graph);
    // Fox's ways, by a ledge or by Bat's rope, have theirs.
    const crawled = beats.filter(({ route }) => route.stretches?.some(({ kind }) => kind === 'crawled'));
    expect(crawled.map(({ game }) => game?.name)).toEqual(['walls']);
    expect(beats.filter(({ game }) => game?.name === 'walls')).toHaveLength(1);
  });
});

describe('the walls that somebody crawls along inside', () => {
  // The first dozen castles of Bearbridge: in some a grille would else be set into one of them.
  const broken: string[] = [];
  let looked = 0;
  for (const seeds of [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]]) beforeAll(() => {
    for (const seed of seeds) {
      const { plan } = planFor(settle({ ...castleNamed('bearbridge')!.recipe, ownWays: 1 }, seed), seed, true);
      const { storeys, mouseholes: { stopped } } = dressCastle(plan);
      for (const one of crawlsOf(storeys).walls) {
        const [floor, ...key] = one.split(' ');
        looked++;
        if (!wallsBehind(storeys, stopped, Number(floor)).walls.has(key.join(' '))) broken.push(`${seed}: ${one}`);
      }
    }
  }, 60_000);
  it('are never broken by what the castle is dressed with', () => {
    expect(looked).toBeGreaterThan(50);
    expect(broken).toEqual([]);
  });
});

describe('the passages inside the walls of a castle whose heist asks for none', () => {
  let plan: FloorPlan;
  beforeAll(() => { plan = firstCastle('goosemere', { ownWays: 0 }, () => true); }, 60_000);
  it('are none of its plan, and are found once each when looked for', () => {
    expect(plan.passages?.filter(({ kind }) => kind === 'crawled') ?? []).toEqual([]);
    const ids = crawlsInside(plan).map(({ id }) => id);
    expect(ids.length).toBeGreaterThan(50);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
