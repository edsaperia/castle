import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids } from '../src/castle/createCastle';
import { type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { placeGames, placeInstead, withGames } from '../src/heist/games';
import { HEIST_GAMES } from '../src/heist/games/list';
import { findBatFlight, startsFlown, withFlight, type BatFlight } from '../src/heist/batFlight';
import { parOf as parOfGlide } from '../src/minigames/glide/glide';
import { findOpeningClimb } from '../src/heist/openingClimb';
import type { Plan } from '../src/heist/plan';
import { nameRooms, type NamedRoom } from '../src/heist/places';
import { rangeIn } from '../src/minigames/shot/place';
import { parOf } from '../src/minigames/shot/shot';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { flatGround } from './helpers/castleChecks';
import { dressedInHooks } from './helpers/castleInHooks';

const take = <T>(placing: Generator<void, T>): T => { for (;;) { const { done, value } = placing.next(); if (done) return value as T; } };

describe('the minigames in a heist', () => {
  let [dressed, level, graph, names, told, plan] = [] as unknown as [DressedCastle, Level, NavGraph, Map<string, NamedRoom>, Plan, Plan];
  /** With the settled ones, and those in place of the shot in the later rounds. */
  const whole = (of: Plan) => take(placeInstead(withGames(of, dressed, level, names), dressed, level, names, { graph }));
  // A castle with a room for a minigame in each of its rounds. Seed 21 was one until the vaults started on the rims of
  // their columns' capitals (#303): with the vault fuller round the columns of the room its round 2 had for the shot,
  // the shot finds no marks there that are in plain sight and clear of the stone. A step in each hook.
  dressedInHooks(settle({}, 31), 31, true, (own) => { dressed = own; });
  beforeAll(() => { level = createMeshLevel([flatGround(dressed.storeys), ...castleSolids(dressed)]); });
  beforeAll(() => { graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); }, 60_000);
  beforeAll(() => {
    names = nameRooms(dressed);
    told = planFromAnswer(dressed, graph, level)!.plan;
    plan = whole(told);
  }, 60_000);

  it('are one in each round of this castle, each in a room that its beat goes through or ends in', () => {
    const games = plan.beats.filter(({ game }) => game);
    expect(games.map(({ round }) => round)).toEqual([1, 2, 3]);
    for (const { game, route, where } of games) expect([...route.through, where.room]).toContain(game!.room);
    expect(new Set(games.map(({ game }) => game!.room)).size).toBe(3);
  });

  it('have the shot once, though this castle has a place for it in each round, and then others that it has not had', () => {
    const had = plan.beats.flatMap(({ game }) => (game ? [game] : []));
    expect(had[0].name).toBe('shot');
    expect(new Set(had.map(({ name }) => name)).size).toBe(3);
    for (const { isRough } of had.slice(1)) expect(isRough).toBe(true);
    // Those that this device has seen least.
    const seen = Object.fromEntries(HEIST_GAMES.map(({ name }) => [name, name === had[1].name ? 5 : 0]));
    const others = [...take(placeInstead(take(placeGames(told, dressed, level, names)), dressed, level, names, { seen, graph })).beats].flatMap(({ game }) => (game ? [game.name] : []));
    expect(others[0]).toBe('shot');
    expect(others[1]).not.toBe(had[1].name);
  });

  it('give their beats their own time as well, and change nothing else', () => {
    plan.beats.forEach((beat, i) => {
      const { game, target, words, ...rest } = beat;
      const { target: before, words: said, ...own } = told.beats[i];
      expect(rest).toEqual(own);
      const range = game?.name === 'shot' ? rangeIn(dressed.storeys, level, game.round, game.seed, game.room)! : undefined;
      if (range || !game) expect(target - before).toBe(range ? parOf(range) : 0);
      else expect(target).toBeGreaterThan(before);
      expect(words.startsWith(said)).toBe(true);
      expect(words.length > said.length).toBe(game !== undefined);
    });
    expect(checkPlan(plan, dressed, graph, level)).toEqual([]);
  });

  it('are never two in a round, nor two in a room, though every beat goes through every room that has a place for one', () => {
    const rooms = plan.beats.flatMap(({ game }) => (game ? [game.room] : []));
    const crowded = { ...told, beats: told.beats.map((beat) => ({ ...beat, route: { ...beat.route, through: rooms } })) };
    const games = whole(crowded).beats.filter(({ game }) => game);
    expect(games.map(({ round }) => round)).toEqual([1, 2, 3]);
    expect(new Set(games.map(({ game }) => game!.room)).size).toBe(3);
  });

  it('are the same again for the same plan', () => expect(whole(told)).toEqual(plan));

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

  describe('the flight that the bat’s first scene begins with', () => {
    let flight: BatFlight;
    const bat = () => told.starts!.find(({ who }) => who === 'bat')!;
    const first = (of: Plan) => of.beats.find(({ who }) => who === 'bat')!;
    beforeAll(() => {
      const looking = findBatFlight({ dressed, level }, graph, bat(), 16);
      for (;;) {
        const { done, value } = looking.next();
        if (!done) continue;
        flight = value!;
        return;
      }
    });

    it('comes in at a window that the bat can walk on from, about as far as the plan had it', () => {
      const { inside, room } = flight.glide.course.window;
      const [start] = startsFlown([{ ...bat(), at: { x: 99, y: 0, z: 99 } }], flight, graph);
      expect(start.where.room).toBe(room);
      expect(start.at).toEqual({ x: inside.x, y: inside.y, z: inside.z });
      expect(Math.hypot(graph.x[start.node] - inside.x, graph.y[start.node] + inside.z)).toBeLessThan(1);
      const flown = planFromAnswer(dressed, graph, level, startsFlown(told.starts!, flight, graph))!.plan;
      expect(flown.beats.length).toBe(told.beats.length);
      expect(flown.beats.map(({ where }) => where)).toEqual(told.beats.map(({ where }) => where));
      // 80 m further at most.
      expect(first(flown).route.length).toBeLessThan(first(told).route.length + 41);
      expect(checkPlan(flown, dressed, graph, level)).toEqual([]);
    });

    it('is on the bat’s first beat alone, which has its time as well, at the round of the heist', () => {
      const flown = withFlight(told, flight);
      const own = first(flown);
      expect(own.comesIn).toEqual({ name: 'glide', round: own.round, seed: 16 });
      expect(own.target - first(told).target).toBe(parOfGlide(flight.glide));
      expect(flown.beats.filter(({ comesIn }) => comesIn)).toHaveLength(1);
      expect(flown.beats.filter((beat, i) => beat !== told.beats[i])).toHaveLength(1);
    });

    it('leaves the bat where the plan has it when the window is too far off to walk from', () => {
      expect(startsFlown(told.starts!, { ...flight, node: undefined }, graph)).toEqual(told.starts);
    });

    it('has none in a plan without the bat', () => {
      expect(findBatFlight({ dressed, level }, graph, undefined, 16).next()).toEqual({ done: true, value: undefined });
    });
  });
});
