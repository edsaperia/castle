import { beforeAll, describe, expect, it } from 'vitest';
import { prizeOf } from '../src/heist/loot';
import { isGreatPrize } from '../src/play/carry';
import { castleSolids, DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { atTheGate, behind, lateness, startClock, tick, type Clock } from '../src/heist/clock';
import { makePlan } from '../src/heist/makePlan';
import { FEATURES } from '../src/castle/features';
import { bearing, bendTo, canSee, exitsOf, guideOn, linesAlong, segmentsOf, wayOut, type Guiding, type Spot } from '../src/heist/guide';
import { kindOf } from '../src/heist/beats';
import { floorName, marksOf, nameRooms } from '../src/heist/places';
import { roomsOf } from '../src/heist/stages';
import { HEIST } from '../src/heist/measures';
import type { Beat, Plan } from '../src/heist/plan';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { TICKS_PER_SECOND } from '../src/player/measures';
import { placePlayer, tick as step, type Player } from '../src/player/movement';
import type { RecipeRequest } from '../src/recipe/recipe';
import { USUAL_RECIPE } from './helpers/usualRecipe';
import { flatGround } from './helpers/castleChecks';
import type { FloorPlan } from '../src/floorplan/floorPlan';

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
const heists: Heist[] = [];
// Each castle a step in each hook, for all six in one took over twenty seconds.
CASTLES.forEach(([recipe, seed], i) => {
  let [plan, dressed, level, graph] = [] as unknown as [FloorPlan, DressedCastle, Level, NavGraph];
  beforeAll(() => { plan = firstPlan(recipe, seed); });
  beforeAll(() => { dressed = dressCastle(plan); });
  beforeAll(() => { level = createMeshLevel([flatGround(dressed.storeys), ...castleSolids(dressed)]); });
  beforeAll(() => { graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); });
  beforeAll(() => { heists[i] = { dressed, level, graph, plan: makePlan(dressed, graph, level) }; });
});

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
  it('has about six beats in its real rooms, the great prize last, and passes every check', () => {
    each(({ dressed, graph, level, plan }) => {
      // The demo's castles have rooms enough for every beat; a small castle may have only a few rooms to be told apart.
      expect(plan.beats.length).toBeGreaterThanOrEqual(dressed.plan.recipe.floors >= 6 ? HEIST.beats : 3);
      expect(plan.beats.length).toBeLessThanOrEqual(HEIST.beats);
      const last = plan.beats.at(-1)!;
      expect([last.kind, last.item?.kind, dressed.storeys.plan.rooms.find(({ id }) => id === last.where.room)?.kind]).toEqual(['pick up', prizeOf(dressed.storeys.plan), 'topRoom']);
      expect(new Set(plan.beats.map(({ where }) => where.room)).size).toBe(plan.beats.length);
      expect(checkPlan(plan, dressed, graph, level)).toEqual([]);
    });
  });

  it('leads no way through the top room before the great prize’s own beat', () => {
    each(({ dressed, graph, plan }) => {
      const crownRoom = dressed.storeys.plan.rooms.find(({ kind }) => kind === 'topRoom')!.id;
      for (const beat of plan.beats.slice(0, -1)) expect(roomsOf(graph, beat.route), beat.words).not.toContain(crownRoom);
    });
  });

  it('is made for a castle with no top room, without a great prize', () => {
    const [{ dressed, graph, level }] = heists;
    // The same castle, its top room taken for a plain chamber.
    const { plan } = dressed.storeys;
    const storeys = Object.create(dressed.storeys, { plan: { value: { ...plan, rooms: plan.rooms.map((room) => (room.kind === 'topRoom' ? { ...room, kind: 'chamber' } : room)) } } });
    const crownless = { ...dressed, storeys };
    const made = makePlan(crownless, graph, level);
    expect(made.beats.length).toBeGreaterThanOrEqual(3);
    expect(made.beats.some(({ item }) => item && isGreatPrize(item.kind))).toBe(false);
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

  // Left and right are allowed, as a person in your ear would say them (Ed's brief on #94): the ban on turns was our
  // reading of his dislike of maps and markers, not his ruling. Compass points, distances, maps and markers stay out.
  it('names only what is on the way and the room arrived in, and never a compass point, a distance or a map, in its whole sentence or its lines', () => {
    const NEVER = /\b(north|south|east|west|metres?|yards?|steps? away|map|marker|arrow|\d)/i;
    each(({ plan }) => {
      for (const { words, named, route, where, stages } of plan.beats) {
        expect(words, words).not.toMatch(NEVER);
        expect(words, words).not.toMatch(/\b(left|right)\b/);
        for (const stage of stages) expect(stage.words, stage.words).not.toMatch(/way out, out/);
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
    // A floor that its room does not rise to is wrong; any that it does is right.
    const room = dressed.storeys.plan.rooms.find(({ id }) => id === first.where.room)!;
    expect(checkPlan({ ...plan, beats: [{ ...first, where: { ...first.where, floor: room.floor + room.floorsHigh } }] }, dressed, graph, level).join('\n')).toMatch(new RegExp(`beat 1 .*the room is on floors ${room.floor} to ${room.floor + room.floorsHigh - 1}, not ${room.floor + room.floorsHigh}`));
    // Begun further on where the plan says its long walk is cut, it is no fault that it starts there.
    expect(checkPlan({ ...broken, beats: broken.beats.map((beat, i) => (i === 2 ? { ...beat, isCut: true as const } : beat)) }, dressed, graph, level).join('\n')).not.toMatch(/beat 3 .*does not start/);
    // With a slower way, a fact no one leaves is no fault.
    expect(checkPlan({ ...plan, beats: [{ ...first, needs: ['a door unlocked'], slower: { 'a door unlocked': 40 } }] }, dressed, graph, level)).toEqual([]);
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
          // The last few steps, to where the thing is within reach.
          for (const spot of [...beat.item.bends ?? [], beat.item.stand!]) {
            const walked = walkTo(level, player, spot.x, -spot.y, 0.06, `the ${beat.item.kind}`);
            [player, ticks] = [walked.player, ticks + walked.ticks];
          }
          expect(Math.hypot(beat.item.at.x - player.x, beat.item.at.z - player.z)).toBeLessThanOrEqual(HEIST.reach);
        }
        const seconds = ticks / TICKS_PER_SECOND;
        expect(seconds, `beat ${i + 1}: ${beat.words}`).toBeLessThanOrEqual(beat.target);
      });
    });
  });
});

describe('the great prize, once taken', () => {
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
          // Longer than when a line only named a room (90): it now says which door, and into what.
          expect(stage.words.length, stage.words).toBeLessThan(115);
          expect(stage.words.endsWith('.')).toBe(true);
        }
        expect(stages.at(-1)!.room).toBe(where.room);
        // The last says what to do, as the whole sentence ends.
        expect(words.endsWith(stages.at(-1)!.words.split(': ')[1])).toBe(true);
      }
    });
  });

  it('tell a door by the side it is on, as the player faces', () => {
    // Facing north (yaw 0), a door to the west is on the left; facing south, on the right. Left is a positive bearing.
    const here = { x: 0, y: 0 };
    expect(bearing(here, 0, { x: -1, y: 0 })).toBeCloseTo(Math.PI / 2);
    expect(bearing(here, Math.PI, { x: -1, y: 0 })).toBeCloseTo(-Math.PI / 2);
    expect(bearing(here, 0, { x: 0, y: 5 })).toBeCloseTo(0);
    expect(Math.abs(bearing(here, 0, { x: 0, y: -5 }))).toBeCloseTo(Math.PI);
    // Facing west (yaw π/2: the drawing's forward is -sin yaw along x), a door to the north is on the right.
    expect(bearing(here, Math.PI / 2, { x: 0, y: 3 })).toBeCloseTo(-Math.PI / 2);
  });

  /** A beat whose way climbs a spiral stair, in the first castle that has one, and a spot in any room of it, on a floor. */
  const climbing = () => {
    // The first castle with a beat whose way climbs a spiral stair.
    const climbs = ({ graph, plan }: Heist) => plan.beats.findIndex(({ route }) => segmentsOf(graph, route).some(({ room, floor, out }) => room.startsWith('stairTower') && out > floor));
    const heist = heists.find((one) => climbs(one) >= 0)!;
    const { dressed, graph, plan } = heist;
    const names = nameRooms(dressed);
    const guide = { graph, storeys: dressed.storeys, names };
    const index = climbs(heist);
    const beat = plan.beats[index];
    const segments = segmentsOf(graph, beat.route);
    const spotIn = (room: string, floor: number, yaw = 0): Spot => {
      const id = graph.room.findIndex((own, k) => own === room && graph.floor[k] === floor && graph.kind[k] === 'cell');
      const any = id >= 0 ? id : graph.room.findIndex((own) => own === room);
      return { room, floor, x: graph.x[any], y: graph.y[any], yaw };
    };
    const act = kindOf(beat.kind).act(names.get(beat.where.room)!, beat.item);
    const step = (state: Guiding | undefined, spot: Spot, seconds = 0.5) => guideOn(guide, state, index, beat.route, act, spot, seconds);
    /** Along the way, room by room, to segment k. */
    const walkTo = (k: number) => {
      let told = step(undefined, spotIn(segments[0].room, segments[0].floor));
      for (let i = 1; i <= k; i++) told = step(told.state, spotIn(segments[i].room, segments[i].floor));
      return told;
    };
    return { heist, guide, index, beat, segments, spotIn, step, walkTo, names };
  };

  it('tick a step done the moment its room is reached', () => {
    const { segments, spotIn, step } = climbing();
    let told = step(undefined, spotIn(segments[0].room, segments[0].floor));
    const first = told.state.words;
    expect(told.cues).toEqual([]);
    told = step(told.state, spotIn(segments[1].room, segments[1].floor));
    expect(told.state.at).toBe(1);
    expect(told.cues).toEqual(['right']);
    // Ticked: where they went, which they saw, rather than the line as it last stood.
    expect(first).toMatch(/\binto\b|stair/);
    expect(told.state.ticked?.words).toMatch(/^(Into|Out into|Onto) .+\.$/);
    // Ticked for a moment, then gone.
    told = step(told.state, spotIn(segments[1].room, segments[1].floor), 3);
    expect(told.state.ticked).toBeUndefined();
  });

  it('go on from the room that a player stands in who was brought there, as at the end of a minigame', () => {
    const { step, segments, spotIn } = climbing();
    const k = segments.length - 2;
    expect(k).toBeGreaterThan(0);
    const { state } = step(undefined, spotIn(segments[k].room, segments[k].floor));
    expect(state.segments[state.at].room).toBe(segments[k].room);
    expect(step(state, spotIn(segments[k + 1].room, segments[k + 1].floor)).cues).toEqual(['arrived']);
  });

  it('go on from that room though furniture cuts off the part of it they stand in, as at the end of a shot over a table', () => {
    const { guide, index, beat, segments, spotIn } = climbing();
    const k = segments.length - 2;
    const spot = spotIn(segments[k].room, segments[k].floor);
    const { graph } = guide;
    const isIn = (id: number) => graph.room[id] === spot.room;
    const nearest = graph.room.flatMap((_, id) => (isIn(id) && graph.floor[id] === spot.floor && graph.next[id].length ? [id] : [])).sort((a, b) => Math.hypot(graph.x[a] - spot.x, graph.y[a] - spot.y) - Math.hypot(graph.x[b] - spot.x, graph.y[b] - spot.y))[0];
    // Joined to itself alone; first the nearest place, then every place in the room.
    for (const isCut of [(id: number) => id === nearest, isIn]) {
      const next = graph.next.map((own, id) => (isCut(id) ? [id] : own.filter((to) => !isCut(to))));
      const { state } = guideOn({ ...guide, graph: { ...graph, next } }, undefined, index, beat.route, 'look', spot, 0.5);
      expect(state.segments[state.at].room).toBe(spot.room);
    }
  });

  it('say at once, and plainly, when the player goes the wrong way, and how to put it right', () => {
    const { heist: { dressed }, segments, spotIn, step, walkTo } = climbing();
    const rooms = segments.map(({ room }) => room);
    // A room next to one on the way, but not on it.
    const k = segments.findIndex(({ room, floor }) => exitsOf(dressed.storeys, room, floor).some(({ to }) => !rooms.includes(to)));
    const start = segments[k];
    const off = exitsOf(dressed.storeys, start.room, start.floor).find(({ to }) => !rooms.includes(to))?.to;
    expect(off).toBeDefined();
    let told = walkTo(k);
    told = step(told.state, spotIn(off!, start.floor));
    expect(told.cues).toEqual(['wrong']);
    expect(told.state.mood).toBe('wrong');
    expect(told.state.words).toMatch(new RegExp(`^That’s not the plan\\. Back (through the same (door|arch|way through)|out into |to the same stair)`));
    // Where the graph has no way on at all (furniture can cut part of it off that a player can still walk out of), the same:
    // back into the room they came from. Before, the line stuck on the old way, said as if from its first room.
    const { heist: { graph }, guide, index, beat } = climbing();
    const cut = { ...graph, next: graph.next.map((next, id) => (graph.room[id] === off ? [] : next)) };
    const act = 'look';
    let alone = guideOn({ ...guide, graph: cut }, undefined, index, beat.route, act, spotIn(segments[0].room, segments[0].floor), 0.5);
    for (let i = 1; i <= k; i++) alone = guideOn({ ...guide, graph: cut }, alone.state, index, beat.route, act, spotIn(segments[i].room, segments[i].floor), 0.5);
    alone = guideOn({ ...guide, graph: cut }, alone.state, index, beat.route, act, spotIn(off!, start.floor), 0.5);
    expect(alone.state.segments[1].room).toBe(start.room);
    expect(alone.state.words).toMatch(/^That’s not the plan\. Back /);
    // Back on the way: right again, and the way goes on from there.
    told = step(told.state, spotIn(start.room, start.floor));
    expect(told.cues).toEqual(['right']);
    expect(told.state.mood).not.toBe('wrong');
    expect(told.state.words).not.toMatch(/^That’s not the plan/);
  });

  it('keep a stair’s line until the right floor, say how many more, and say when the player has gone too far', () => {
    const { segments, spotIn, step, walkTo } = climbing();
    const k = segments.findIndex(({ room, floor, out }) => room.startsWith('stairTower') && out > floor);
    const stair = segments[k];
    let told = walkTo(k - 1);
    // Before it: which stair, and how far it goes.
    expect(told.state.words).toMatch(new RegExp(`spiral stair.*[:,] up ${['', 'one', 'two', 'three'][stair.out - stair.floor]} floors?, to the `));
    told = step(told.state, spotIn(stair.room, stair.floor));
    expect(told.state.words).toMatch(/^Up a spiral stair: (one|two|three) floors?, to the /);
    expect(told.state.mood).toBe('climb');
    if (stair.out - stair.floor > 1) {
      told = step(told.state, { ...spotIn(stair.room, stair.floor), floor: stair.floor + 1 });
      expect(told.state.words).toMatch(/^One more floor/);
    }
    // One floor too far.
    told = step(told.state, { ...spotIn(stair.room, stair.floor), floor: stair.out + 1 });
    expect(told.state.words).toMatch(/^Too far, for the plan: down one floor, to the /);
    expect(told.cues).toEqual(['wrong']);
    // By height, as the page tells it: part way up the last flight, nearly there; below where they got on, the wrong way.
    const at = (height: number) => step(told.state, { ...spotIn(stair.room, stair.floor), floor: Math.floor(height / 2 + 0.2) + 1, height });
    told = at((stair.out - 1) * 2 - 0.9);
    expect(told.state.words).toMatch(new RegExp(`^The next landing is ours, on the ${floorName(stair.out)}, by the door on the right as we come to it\\.$`));
    told = at((stair.floor - 1) * 2 - 2);
    if (stair.floor > 1) expect(told.state.words).toBe('The plan goes up this stair, not down.');
    // On the floor to leave by: off here, and by which door.
    told = step(told.state, { ...spotIn(stair.room, stair.floor), floor: stair.out });
    expect(told.state.words).toMatch(new RegExp(`^This is our floor, the ${floorName(stair.out)}\\. The\\b`));
  });

  it('say more to a player who stands and hesitates', () => {
    const { segments, spotIn, step, walkTo, names } = climbing();
    // A room whose next on the way has something to look for.
    const k = segments.findIndex((_, i) => {
      const next = names.get(segments[i + 1]?.room ?? '');
      return i < segments.length - 2 && next?.isNotable && next.landmark && !next.name.includes(next.landmark.replace(/^the /, '')) && !next.kind.startsWith('stair') && next.kind !== 'courtyard' && !segments[i].room.startsWith('stair');
    });
    expect(k).toBeGreaterThanOrEqual(0);
    let told = step(walkTo(k).state, spotIn(segments[k].room, segments[k].floor), 0.5);
    const short = told.state.words;
    expect(short).not.toMatch(/The one with/);
    for (let s = 0; s < 5; s++) told = step(told.state, spotIn(segments[k].room, segments[k].floor), 1);
    expect(told.state.words).toMatch(/The one with /);
    expect(told.state.words, `${short} / ${told.state.words}`).toContain(short.replace(/\.$/, ''));
  });

  // An instrument, as the coordinator asked: how often a walker who knows only the words has to guess. Following the
  // lines, coming into each room the way it walks, a walker guesses wherever a line does not pick out one way out.
  // Playtesters were sent at walls and barred gates by a way out pointed at as the crow flies.
  it('tell a way out that cannot be seen from where the player stands by the way there, never through a wall', () => {
    let [unseen, told] = [0, 0];
    each(({ dressed, graph, plan }) => {
      const guide = { graph, storeys: dressed.storeys, names: nameRooms(dressed) };
      for (const beat of plan.beats) {
        const segments = segmentsOf(graph, beat.route);
        segments.slice(0, -1).forEach((segment, i) => {
          const { door } = segment;
          const room = dressed.storeys.plan.rooms.find(({ id }) => id === segment.room)!;
          if (!door || room.kind.startsWith('stair') || segment.out !== segment.floor) return;
          // From the middle of the cell of the room farthest from its way out, of those from which it can be walked to without
          // leaving the room: furniture can cut a room in parts.
          const end = graph.room.findIndex((id, k) => id === '' && graph.floor[k] === segment.out && Math.hypot(graph.x[k] - door.x, graph.y[k] - door.y) < 0.01);
          const reach = new Set([end]);
          const queue = [end];
          while (queue.length) {
            for (const next of graph.next[queue.shift()!]) {
              const isOwn = graph.floor[next] === segment.out && (graph.room[next] === room.id || (graph.room[next] === '' && graph.next[next].every((other) => graph.room[other] === room.id)));
              if (isOwn && !reach.has(next)) { reach.add(next); queue.push(next); }
            }
          }
          const own = [...reach].filter((k) => graph.kind[k] === 'cell').map((k) => ({ x: graph.x[k], y: graph.y[k] }));
          const spot = own.sort((a, b) => Math.hypot(b.x - door.x, b.y - door.y) - Math.hypot(a.x - door.x, a.y - door.y))[0];
          if (!spot) return;
          if (canSee(dressed.storeys, room.id, segment.out, spot, door)) return;
          unseen++;
          const from = { ...spot, facing: 0, as: 'start' as const };
          const { words } = wayOut(guide, { room: room.id, floor: segment.out }, from, segments[i + 1].room, door);
          // With no sign here, only what says that there is a corner can be right.
          expect(words, `${room.id}: "${words}"`).toMatch(/, (then )?round the corner[,.:]/);
          expect(bendTo(guide, { room: room.id, floor: segment.out }, spot, door)).toBeDefined();
          told++;
        });
      }
    });
    console.log(`${unseen} ways out out of sight from the far side of their rooms, ${told} told so`);
    expect(unseen).toBeGreaterThan(0);
    expect(told).toBeGreaterThan(0);
  });

  it('let a walker who follows the lines never guess', () => {
    let [beats, rooms, guesses, byMarks, bending, inside] = [0, 0, 0, 0, 0, 0];
    each(({ dressed, graph, plan }) => {
      const names = nameRooms(dressed);
      for (const beat of plan.beats) {
        const lines = linesAlong({ graph, storeys: dressed.storeys, names, marks: marksOf(dressed) }, beat.route, kindOf(beat.kind).act(names.get(beat.where.room)!, beat.item));
        beats++;
        byMarks += lines.filter(({ words }) => / by (a|the) [a-z ]+[,.]/.test(words)).length;
        bending += lines.filter(({ words }) => /, round the corner/.test(words)).length;
        inside += lines.filter(({ words }) => / Then just inside, (on the (left|right)|back the other way)[,.]/.test(words)).length;
        rooms += lines.length;
        guesses += lines.filter(({ isOne }) => !isOne).length;
      }
    });
    console.log(`${guesses} guesses in ${beats} beats, ${rooms} lines, ${byMarks} telling a way out by something beside it, ${bending} round a bend, ${inside} with the turn just inside the next room`);
    // A turn a step inside the next room is said before its door, so that the player does not walk on past it.
    expect(inside).toBeGreaterThan(0);
    // Something to see beside a way out is used where ways out of a kind are on the same side.
    expect(byMarks).toBeGreaterThan(0);
    expect(beats).toBeGreaterThan(20);
    expect(guesses).toBe(0);
  });
});
