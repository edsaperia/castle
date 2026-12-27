import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { atTheGate, behind, lateness, startClock, tick, type Clock } from '../src/heist/clock';
import { makePlan } from '../src/heist/makePlan';
import { routeTo } from '../src/heist/route';
import { answerFromCastle, planFromAnswer, writeAsk } from '../src/heist/fromAsk';
import { FEATURES } from '../src/castle/features';
import { followWay } from '../src/heist/following';
import { floorName, nameRooms } from '../src/heist/places';
import { guessesOf, roomMap, roomsOf } from '../src/heist/stages';
import { HEIST } from '../src/heist/measures';
import type { Beat, Plan } from '../src/heist/plan';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { TICKS_PER_SECOND } from '../src/player/measures';
import { placePlayer, tick as step, type Player } from '../src/player/movement';
import type { RecipeRequest } from '../src/recipe/recipe';
import { USUAL_RECIPE } from './helpers/usualRecipe';

/** A plan drawn by hand: three beats of 10, 20 and 30 s. */
const HAND: Plan = {
  seed: 0, crew: ['fox'],
  beats: [10, 20, 30].map((target, i): Beat => ({
    kind: 'walk', who: 'fox', where: { room: `r${i}`, floor: 1 }, hour: 23, route: { path: [], length: 0, through: [] },
    target, needs: [], leaves: [], slower: {}, words: '', stages: [], named: { rooms: [], landmark: '' },
  })),
};
/** Lets a running clock go on for some seconds in steps of one, then says whether the beat is done. */
const play = (clock: Clock, seconds: number, isDone = true, blownAfter = 30) => {
  for (let k = 1; k < seconds; k++) clock = tick(HAND, clock, 1, false, blownAfter);
  return tick(HAND, clock, 1, isDone, blownAfter);
};

describe('the heist’s clock', () => {
  it('does not run on the walk up, and starts at the gate', () => {
    let clock = startClock();
    clock = tick(HAND, clock, 100, false);
    expect(clock).toEqual(startClock());
    clock = atTheGate(clock);
    expect(clock.state).toBe('running');
    expect(behind(HAND, clock)).toBe(0);
  });

  it('keeps one running total of how far ahead or behind the plan is', () => {
    let clock = atTheGate(startClock());
    // 12 s against 10: 2 behind. 15 against 20: 3 ahead in all.
    clock = play(clock, 12);
    expect(behind(HAND, clock)).toBe(2);
    clock = play(clock, 15);
    expect(behind(HAND, clock)).toBe(-3);
    expect(lateness(behind(HAND, clock))).toBe('3 s ahead');
    // Into the third, of 30: not late for it until 30 s have gone. At 35, 5 late for it, and 2 behind in all.
    for (let k = 0; k < 29; k++) clock = tick(HAND, clock, 1, false);
    expect(behind(HAND, clock)).toBe(-3);
    for (let k = 0; k < 6; k++) clock = tick(HAND, clock, 1, false);
    expect(behind(HAND, clock)).toBe(2);
    expect(lateness(2)).toBe('2 s behind');
    clock = tick(HAND, clock, 1, true);
    // 36 s against 30: 6 more, and 3 ahead before: 3 behind, and done.
    expect(clock.state).toBe('done');
    expect(clock.took).toEqual([12, 15, 36]);
    expect(behind(HAND, clock)).toBe(3);
  });

  it('is blown once the total is too far behind', () => {
    let clock = atTheGate(startClock());
    // 25 s against 10 is 15 behind; with 20 allowed, still on. Then 20 s into the second, of 20: still 15.
    clock = play(clock, 25, true, 20);
    expect(clock.state).toBe('running');
    for (let k = 0; k < 25; k++) clock = tick(HAND, clock, 1, false, 20);
    // 25 s into it: 5 over its target, 20 behind in all, not yet over 20. One more second: 21, blown.
    expect(clock.state).toBe('running');
    clock = tick(HAND, clock, 1, false, 20);
    expect(clock.state).toBe('blown');
    expect(behind(HAND, clock)).toBe(21);
  });
});

/** Castles of several shapes and sizes, on flat ground. */
const CASTLES: [RecipeRequest, number][] = [
  [DEMO_RECIPE, 1], [DEMO_RECIPE, 3], [DEMO_RECIPE, 7],
  [{ ...USUAL_RECIPE, floors: 4, symmetry: 'mirror' }, 7],
  [{ floors: 3, pathsToTopRoom: 2, otherDestinationRooms: 4 }, 6],
  [{ floors: 7, pathsToTopRoom: 5, otherDestinationRooms: 12 }, 8],
];
interface Heist { dressed: DressedCastle; level: Level; graph: NavGraph; plan: Plan }
let heists: Heist[] = [];
beforeAll(() => {
  heists = CASTLES.map(([recipe, seed]) => {
    const dressed = dressCastle(firstPlan(recipe, seed));
    const flat = new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2).translate(0, -0.02, 0);
    const level = createMeshLevel([flat, ...castleSolids(dressed)]);
    const graph = buildNavGraph(dressed.storeys);
    while (!clearJoins(graph, level)(1000));
    return { dressed, level, graph, plan: makePlan(dressed, graph, level) };
  });
}, 120_000);

/** Checks one castle's heist, and says which it was if it fails. */
const of = (heist: Heist, check: (heist: Heist) => void) => {
  try {
    check(heist);
  } catch (error) {
    (error as Error).message = `${JSON.stringify(heist.dressed.plan.recipe)}, seed ${heist.dressed.plan.seed}: ${(error as Error).message}`;
    throw error;
  }
};
const each = (check: (heist: Heist) => void) => {
  expect(heists).toHaveLength(CASTLES.length);
  for (const heist of heists) of(heist, check);
};

describe('a plan for a castle', () => {
  it('has about six beats in its real rooms, the crown last, and passes every check', () => {
    each(({ dressed, graph, level, plan }) => {
      // The demo's castles have rooms enough for every beat; a small castle may have only a few rooms to be told apart.
      expect(plan.beats.length).toBeGreaterThanOrEqual(dressed.plan.recipe.floors >= 6 ? HEIST.beats : 3);
      expect(plan.beats.length).toBeLessThanOrEqual(HEIST.beats);
      const last = plan.beats.at(-1)!;
      expect([last.kind, last.item?.kind, dressed.storeys.plan.rooms.find(({ id }) => id === last.where.room)?.kind]).toEqual(['pick up', 'Crown', 'topRoom']);
      expect(new Set(plan.beats.map(({ where }) => where.room)).size).toBe(plan.beats.length);
      expect(checkPlan(plan, dressed, graph, level)).toEqual([]);
    });
  });

  it('leads no way through the crown room before the crown’s own beat', () => {
    each(({ dressed, graph, plan }) => {
      const crownRoom = dressed.storeys.plan.rooms.find(({ kind }) => kind === 'topRoom')!.id;
      for (const beat of plan.beats.slice(0, -1)) expect(roomsOf(graph, beat.route), beat.words).not.toContain(crownRoom);
    });
  });

  it('is made for a castle with no crown room, without the crown', () => {
    const [{ dressed, graph, level }] = heists;
    // The same castle, its top room taken for a plain chamber.
    const { plan } = dressed.storeys;
    const storeys = Object.create(dressed.storeys, { plan: { value: { ...plan, rooms: plan.rooms.map((room) => (room.kind === 'topRoom' ? { ...room, kind: 'chamber' } : room)) } } });
    const crownless = { ...dressed, storeys };
    const made = makePlan(crownless, graph, level);
    expect(made.beats.length).toBeGreaterThanOrEqual(3);
    expect(made.beats.some(({ item }) => item?.kind === 'Crown')).toBe(false);
    expect(checkPlan(made, crownless, graph, level)).toEqual([]);
  });

  it('is the same for the same castle, and another for another', () => {
    each(({ dressed, graph, level, plan }) => expect(makePlan(dressed, graph, level)).toEqual(plan));
    expect(heists[0].plan.beats.map(({ where }) => where.room)).not.toEqual(heists[1].plan.beats.map(({ where }) => where.room));
  });

  it('times each beat as its way at the walking pace and its allowance', () => {
    each(({ plan }) => {
      for (const { route, target, kind } of plan.beats) expect(target).toBe(Math.round(route.length / HEIST.pace + HEIST.allowance[kind]));
    });
  });

  it('names only what is on the way and the room arrived in, and never a turn, a direction, a distance or a map, in its whole sentence or its stages', () => {
    const NEVER = /\b(left|right|turn|north|south|east|west|ahead|behind|straight|metres?|yards?|steps? away|map|marker|arrow|\d)/i;
    each(({ plan }) => {
      for (const { words, named, route, where, stages } of plan.beats) {
        expect(words, words).not.toMatch(NEVER);
        for (const room of named.rooms) expect(room === where.room || route.through.includes(room), `${room} in "${words}"`).toBe(true);
        for (const stage of stages) expect(stage.words, stage.words).not.toMatch(NEVER);
        expect(words.endsWith('.')).toBe(true);
      }
    });
  });

  it('says what is wrong with a plan that cannot be carried out', () => {
    const [{ dressed, graph, level, plan }] = heists;
    const [first, second] = plan.beats;
    const broken: Plan = {
      ...plan,
      beats: [
        { ...first, needs: ['a door unlocked'] },
        { ...second, where: { room: 'nowhere-1', floor: 1 } },
        { ...first, named: { ...first.named, rooms: ['courtyard-99', ...first.named.rooms] }, route: { ...first.route, path: [first.route.path[0], first.route.path.at(-1)!] } },
      ],
    };
    const problems = checkPlan(broken, dressed, graph, level).join('\n');
    expect(problems).toMatch(/beat 1 .*needs "a door unlocked", which no beat before leaves/);
    expect(problems).toMatch(/beat 2 .*no such room/);
    expect(problems).toMatch(/beat 3 .*does not start where fox’s beat before ended/);
    expect(problems).toMatch(/beat 3 .*its way is broken/);
    expect(problems).toMatch(/beat 3 .*its words name courtyard-99, which is not on the way/);
    // With a slower way, a fact no one leaves is no fault.
    expect(checkPlan({ ...plan, beats: [{ ...first, needs: ['a door unlocked'], slower: { 'a door unlocked': 40 } }] }, dressed, graph, level)).toEqual([]);
  });
});

describe('a heist written first, and what a castle gives of it', () => {
  it('asks for the gate hall first and the crown room last, both musts, and a way between each of the crew’s stops', () => {
    const ask = writeAsk(5, 2);
    expect(ask.crew).toEqual(['fox', 'bat']);
    expect([ask.stops[0].purpose, ask.stops[0].rank, ask.stops.at(-1)!.purpose, ask.stops.at(-1)!.rank]).toEqual(['gate hall', 'must', 'crown room', 'must']);
    // Five beats between them, the bat's first stop where it starts, so eight stops in all.
    expect(ask.stops.filter(({ isStart }) => isStart).map(({ who }) => who)).toEqual(['bat']);
    expect(ask.stops).toHaveLength(8);
    // Every way joins two stops of the same one of the crew, the gate hall counting as the fox's.
    const byId = new Map(ask.stops.map((stop) => [stop.id, stop]));
    for (const { from, to } of ask.ways) expect(byId.get(from)!.who).toBe(byId.get(to)!.who);
    // Stops less the first stop of each: eight less two.
    expect(ask.ways).toHaveLength(6);
    // At each way a true sign and a false one, the same kind, telling different things.
    for (const way of ask.ways) {
      const [t, f] = ask.signs.filter((sign) => sign.way.from === way.from && sign.way.to === way.to);
      expect([t.isTrue, f.isTrue, t.kind === f.kind, t.subject === f.subject]).toEqual([true, false, true, false]);
    }
    // Up to 8 things passed on one floor, 13 for each floor climbed (#106): a height class apart counts as a floor.
    const HEIGHT = { ground: 0, low: 1, high: 2, top: 3 };
    for (const { from, to, mostRooms } of ask.ways) {
      const floors = Math.abs(HEIGHT[byId.get(to)!.where.height] - HEIGHT[byId.get(from)!.where.height]);
      expect(mostRooms).toBe(floors === 0 ? 8 : 13 * floors);
    }
    expect(ask.ways.map(({ mostRooms }) => mostRooms)).toContain(8);
    expect(writeAsk(5, 2)).toEqual(ask);
    expect(writeAsk(6, 2).stops.map(({ purpose }) => purpose)).not.toEqual(ask.stops.map(({ purpose }) => purpose));
  });

  it('asks for no more of the crew than the castle has paths to its top room', () => {
    expect(writeAsk(1, 5).crew).toEqual(['fox', 'bat', 'mouse', 'dachshund']);
    expect(writeAsk(1, 5, 2).crew).toEqual(['fox', 'bat']);
    expect(writeAsk(1, 3, 6).crew).toEqual(['fox', 'bat', 'mouse']);
  });

  it('answers each thing asked in the second part, once furnished, and picks up only what was given', () => {
    each(({ dressed, graph, level }) => {
      const ask = writeAsk(dressed.plan.seed);
      const answer = answerFromCastle(ask, dressed, graph);
      expect(answer.things.map(({ asked }) => asked.stop)).toEqual(ask.stops.filter(({ thing }) => thing).map(({ id }) => id));
      const { plan } = planFromAnswer(ask, answer, dressed, graph, level);
      const takenIn = new Set(answer.things.flatMap((one) => (one.given ? one.rooms : [])));
      for (const beat of plan.beats) if (beat.kind === 'pick up') expect(takenIn.has(beat.where.room)).toBe(true);
      // With no thing given, nothing is picked up.
      const none = { ...answer, things: answer.things.map((one) => ({ asked: one.asked, given: false as const, why: 'none' })) };
      expect(planFromAnswer(ask, none, dressed, graph, level).plan.beats.every(({ kind }) => kind === 'walk')).toBe(true);
    });
  });

  it('is told as a plan from the answer alone, every stop given in its room, and passes every check', () => {
    each(({ dressed, graph, level }) => {
      const ask = writeAsk(dressed.plan.seed);
      const answer = answerFromCastle(ask, dressed, graph);
      const { plan, dropped } = planFromAnswer(ask, answer, dressed, graph, level);
      const given = answer.stops.filter((one) => one.given);
      // A beat in each room given, the gate hall's aside, where the fox starts.
      expect(plan.beats.map(({ where }) => where.room)).toEqual(given.slice(1).map((one) => (one.given ? one.rooms[0] : '')));
      expect(dropped).toHaveLength(answer.stops.length - given.length);
      expect(checkPlan(plan, dressed, graph, level)).toEqual([]);
      expect(plan.beats.at(-1)!.where.room).toBe(dressed.storeys.plan.rooms.find(({ kind }) => kind === 'topRoom')!.id);
    });
  });

  it('leads no way through the crown room before its beat, where the shortest would', () => {
    // In the demo's castle of seed 7 the shortest way from the gate hall to the portrait gallery passes the crown room.
    const { dressed, graph, level } = heists.find(({ dressed: { plan } }) => plan.seed === 7 && plan.recipe.floors === 6)!;
    const ask = writeAsk(7);
    const [gate, crown] = [ask.stops[0], ask.stops.at(-1)!];
    const gallery = { ...ask.stops[1], id: 'g', purpose: 'portrait gallery' as const, where: { height: 'high' as const }, thing: undefined };
    const asked = { ...ask, stops: [gate, gallery, crown], ways: [], signs: [] };
    const answer = answerFromCastle(asked, dressed, graph);
    const crownRoom = dressed.storeys.plan.rooms.find(({ kind }) => kind === 'topRoom')!.id;
    const room = answer.stops[1].given ? answer.stops[1].rooms[0] : '';
    expect(room).toBe('chamber-107');
    const shortest = routeTo(graph, graph.cell.findIndex((cell, id) => cell === dressed.plan.gate.cell && graph.floor[id] === dressed.plan.gate.floor && graph.kind[id] === 'cell'),
      graph.room.flatMap((own, id) => (own === room && graph.kind[id] === 'cell' ? [id] : [])))!;
    expect(roomsOf(graph, shortest)).toContain(crownRoom);
    // With no way given, the plan finds its own, round the crown room.
    const { plan } = planFromAnswer(asked, answer, dressed, graph, level);
    expect(plan.beats.map(({ where }) => where.room)).toEqual([room, crownRoom]);
    expect(roomsOf(graph, plan.beats[0].route)).not.toContain(crownRoom);
    expect(checkPlan(plan, dressed, graph, level)).toEqual([]);
    // And the way the stand-in gives keeps round it too.
    const withWay = answerFromCastle({ ...asked, ways: [{ from: gate.id, to: 'g', climb: 'up', mostRooms: 99, rank: 'would like' }] }, dressed, graph);
    expect(withWay.ways[0].given && withWay.ways[0].rooms).not.toContain(crownRoom);
  });

  it('keeps each beat to the rooms of the way given, or says it could not', () => {
    let tried = 0;
    each(({ dressed, graph, level }) => {
      const ask = writeAsk(dressed.plan.seed);
      const answer = answerFromCastle(ask, dressed, graph);
      // The stand-in gives each way as the shortest; take out of one a room it passes, as a builder might give another way.
      const i = answer.ways.findIndex((way) => way.given && way.rooms.length > 2);
      const way = answer.ways[i];
      if (!way?.given) return;
      const left = way.rooms[Math.floor(way.rooms.length / 2)];
      const other = { ...way, rooms: way.rooms.filter((room) => room !== left) };
      const ways = answer.ways.map((one, k) => (k === i ? other : one));
      const { plan, unkept } = planFromAnswer(ask, { ...answer, ways }, dressed, graph, level);
      const to = answer.stops.find((one) => one.asked.id === way.asked.to)!;
      const beat = plan.beats.find(({ where }) => to.given && where.room === to.rooms[0])!;
      tried++;
      // Kept to the way given if it can be walked; else the shortest, and the plan says the way was not kept.
      const isKept = roomsOf(graph, beat.route).every((room) => other.rooms.includes(room));
      expect(isKept || unkept.some((line) => line.startsWith(`the way to the ${to.asked.purpose}: the way given cannot be walked`))).toBe(true);
    });
    expect(tried).toBeGreaterThan(0);
  });

  it('drops a stop the castle cannot give, and says why', () => {
    const [{ dressed, graph, level }] = heists;
    const ask = writeAsk(1);
    // A castle has one crown room: a second can't be given.
    const second = { ...ask.stops.at(-1)!, id: 'x1' };
    const asked = { ...ask, stops: [...ask.stops, second] };
    const answer = answerFromCastle(asked, dressed, graph);
    const one = answer.stops.find(({ asked: { id } }) => id === 'x1')!;
    expect(one.given).toBe(false);
    if (!one.given) expect(one.why).toMatch(/no crown room/);
    const { plan, dropped } = planFromAnswer(asked, answer, dressed, graph, level);
    const before = planFromAnswer(ask, answerFromCastle(ask, dressed, graph), dressed, graph, level);
    expect(dropped).toEqual([...before.dropped, 'crown room: no crown room that the words can name alone can be got to']);
    expect(plan.beats).toEqual(before.plan.beats);
    expect(checkPlan(plan, dressed, graph, level)).toEqual([]);
  });

  it('keeps each of a crew of two on their own way, from where they start', () => {
    each(({ dressed, graph, level }) => {
      const ask = writeAsk(dressed.plan.seed, 2);
      const { plan } = planFromAnswer(ask, answerFromCastle(ask, dressed, graph), dressed, graph, level);
      const answer = answerFromCastle(ask, dressed, graph);
      // The bat's first beat sets out from the court where it waits; checkPlan follows each of them from there.
      const court = answer.stops.find(({ asked }) => asked.who === 'bat' && asked.isStart)!;
      const bat = plan.beats.find(({ who }) => who === 'bat');
      if (court.given && bat) expect(graph.room[bat.route.path[0]]).toBe(court.rooms[0]);
      expect(plan.beats.every(({ who }) => ask.crew.includes(who))).toBe(true);
      expect(plan.beats.some(({ who }) => who === 'bat')).toBe(true);
      expect(checkPlan(plan, dressed, graph, level)).toEqual([]);
    });
  });
});

/** Walks to a place as the player does, at the walking pace, and says how many ticks it took. */
function walkTo(level: Level, player: Player, x: number, z: number, near: number, name: string): { player: Player; ticks: number } {
  let ticks = 0;
  while (Math.hypot(x - player.x, z - player.z) > near) {
    if (++ticks > 60 * 60) throw new Error(`stuck at ${player.x.toFixed(2)}, ${player.y.toFixed(2)}, ${player.z.toFixed(2)} on the way to ${name}`);
    player = step(level, { ...player, yaw: Math.atan2(player.x - x, player.z - z) }, { right: 0, forward: 1, fast: false });
  }
  return { player, ticks };
}

describe('a plan', () => {
  // A castle to each test: on CI, all of them walked in one come near the time a test may take.
  it.each(CASTLES.map((_, i) => i))('can be carried out by a walker who never runs, within every beat’s target: castle %i', (castle) => {
    of(heists[castle], ({ level, graph, plan }) => {
      expect(plan.beats.length).toBeGreaterThan(0);
      const [startAt] = plan.beats[0].route.path;
      let player: Player = { ...placePlayer(graph.x[startAt], graph.height[startAt], -graph.y[startAt]), standing: true };
      plan.beats.forEach((beat, i) => {
        let ticks = 0;
        // From a thing picked up, first the steps back to the graph.
        for (const id of beat.route.path) {
          const walked = walkTo(level, player, graph.x[id], -graph.y[id], 0.06, `place ${id} of beat ${i + 1}`);
          [player, ticks] = [walked.player, ticks + walked.ticks];
        }
        if (beat.item) {
          // The last few steps, straight to where the thing is within reach.
          const walked = walkTo(level, player, beat.item.stand!.x, -beat.item.stand!.y, 0.06, `the ${beat.item.kind}`);
          [player, ticks] = [walked.player, ticks + walked.ticks];
          expect(Math.hypot(beat.item.at.x - player.x, beat.item.at.z - player.z)).toBeLessThanOrEqual(HEIST.reach);
        }
        const seconds = ticks / TICKS_PER_SECOND;
        expect(seconds, `beat ${i + 1}: ${beat.words}`).toBeLessThanOrEqual(beat.target);
      });
    });
  });
});

describe('the crown, once taken', () => {
  it('is hidden by the heist after the prototypes have put it back, picture by picture: their order in the list', () => {
    const names = FEATURES.map(({ name }) => name);
    expect(names).toContain('prototypes');
    expect(names.indexOf('heist')).toBeGreaterThan(names.indexOf('prototypes'));
  });
});

describe('the words of a plan', () => {
  it('count floors as a Briton does: the ground floor, then the first', () => {
    expect([1, 2, 3, 4, 5, 6].map(floorName)).toEqual(['ground floor', 'first floor', 'second floor', 'third floor', 'fourth floor', 'fifth floor']);
    // In a real castle: a room entered on the plan's floor 5 is "on the fourth floor".
    const names = [...nameRooms(heists[0].dressed).values()];
    const upstairs = names.find(({ floor, name }) => floor === 5 && name.includes(' on the '));
    expect(upstairs?.name).toMatch(/ on the fourth floor$/);
  });

  it('come in short stages, each to a room on the way in its order, the last being the place and what to do there', () => {
    each(({ graph, plan }) => {
      for (const { stages, route, where, words } of plan.beats) {
        expect(stages.length).toBeGreaterThan(0);
        const rooms = roomsOf(graph, route);
        let at = 0;
        for (const stage of stages) {
          const found = rooms.indexOf(stage.room, at);
          expect(found, `${stage.room} in "${words}"`).toBeGreaterThan(0);
          at = found;
          expect(stage.words.length, stage.words).toBeLessThan(90);
          expect(stage.words.endsWith('.')).toBe(true);
        }
        expect(stages.at(-1)!.room).toBe(where.room);
        // The last says what to do, as the whole sentence ends.
        expect(words.endsWith(stages.at(-1)!.words.split(': ')[1])).toBe(true);
      }
    });
  });

  it('go on a stage once its room is reached, and give a new way, without blame, from a room off the way', () => {
    const [{ dressed, graph, plan }] = heists;
    const own = { graph, map: roomMap(dressed.storeys), names: nameRooms(dressed), plan };
    const beat = plan.beats.findIndex(({ stages }) => stages.length >= 2);
    expect(beat).toBeGreaterThanOrEqual(0);
    const { stages, route } = plan.beats[beat];
    const rooms = roomsOf(graph, route);
    let way = followWay(own, undefined, beat, rooms[0], { x: 0, y: 0 });
    expect(way.stage).toBe(0);
    way = followWay(own, way, beat, stages[0].room, { x: 0, y: 0 });
    expect(way.stage).toBe(1);
    expect(way.stages).toBe(stages);
    // A room not on the way, from which the end can be got to: a new way from there.
    const off = graph.room.findIndex((room, id) => room && !rooms.includes(room) && graph.kind[id] === 'cell' && graph.next[id].length > 0
      && graph.floor[id] === graph.floor[route.path[0]] && Math.hypot(graph.x[id] - graph.x[route.path[0]], graph.y[id] - graph.y[route.path[0]]) < 6);
    expect(off).toBeGreaterThanOrEqual(0);
    way = followWay(own, way, beat, graph.room[off], { x: graph.x[off], y: graph.y[off] });
    expect(way.stage).toBe(0);
    expect(way.rooms[0]).toBe(graph.room[off]);
    expect(way.rooms.at(-1)).toBe(plan.beats[beat].where.room);
    expect(way.stages.at(-1)!.room).toBe(plan.beats[beat].where.room);
    for (const { words } of way.stages) expect(words).not.toMatch(/wrong|lost|back|again|should|instead/i);
  });

  // An instrument, as the coordinator asked: how often a walker that knows only the words, and what it can see from each
  // junction, has to guess, and between how many ways. It asserts only that the stages make it guess less than the last
  // line alone would.
  it('let a walker who knows only the words guess less often than the place alone would', () => {
    let [beats, junctions, withStages, alone] = [0, 0, [] as number[], [] as number[]];
    each(({ dressed, graph, plan }) => {
      const [map, names] = [roomMap(dressed.storeys), nameRooms(dressed)];
      for (const beat of plan.beats) {
        beats++;
        junctions += roomsOf(graph, beat.route).length - 1;
        withStages.push(...guessesOf(graph, beat.route, map, names, beat.stages));
        alone.push(...guessesOf(graph, beat.route, map, names, beat.stages.slice(-1)));
      }
    });
    const share = (guesses: number[]) => `${guesses.length} guesses in ${beats} beats (${junctions} rooms passed), between ${guesses.length ? (guesses.reduce((a, b) => a + b, 0) / guesses.length).toFixed(1) : 0} ways on average`;
    console.log(`with stages: ${share(withStages)}; with the place alone: ${share(alone)}`);
    expect(beats).toBeGreaterThan(20);
    expect(withStages.length).toBeLessThan(alone.length);
  });
});
