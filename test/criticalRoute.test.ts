import { beforeAll, describe, expect, it } from 'vitest';
import { DEMO_RECIPE } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { createFloorPlan } from '../src/floorplan/createFloorPlan';
import type { CriticalAnswer, FloorPlan, Room } from '../src/floorplan/floorPlan';
import { nameRooms } from '../src/heist/places';
import { criticalRefusals, withWaysIn, type CriticalPlace, type CriticalRoute, type CriticalStop, type CriticalWay } from '../src/recipe/criticalRoute';
import { readRecipe } from '../src/recipe/recipe';
import { crewPaths, floorsFor, floorsOf } from '../src/topology/criticalStops';
import { randomAsk } from './helpers/criticalAsks';
import { gather, roomAt, spotKey, walkable, walks } from './helpers/floorPlans';
import { countSeparatePaths } from './helpers/separatePaths';

const stop = (id: string, who: string, purpose: CriticalStop['purpose'], height: CriticalStop['where']['height'], rank: CriticalStop['rank'] = 'would like'): CriticalStop =>
  ({ id, who, purpose, where: { height }, isOnly: true, rank });
const way = (from: string, to: string, climb: CriticalWay['climb'], mostRooms = 20): CriticalWay => ({ from, to, climb, mostRooms, rank: 'would like' });

/** Two of the crew: one in by the gate, and one from the best bedchamber to the crown. */
const ASK: CriticalRoute = {
  stops: [
    stop('s1', 'fox', 'gate hall', 'ground', 'must'), stop('s2', 'fox', 'kitchen', 'ground'), stop('s3', 'fox', 'library', 'low', 'must'),
    stop('s4', 'bat', 'best bedchamber', 'low'), stop('s5', 'bat', 'chapel', 'high'), stop('s6', 'bat', 'crown room', 'top', 'must'),
  ],
  ways: [way('s1', 's2', 'level', 8), way('s2', 's3', 'up', 13), way('s4', 's5', 'up', 26), way('s5', 's6', 'up', 26)],
};

type Has = { given: true };
const given = <T extends { given: boolean }>(all: readonly T[]) => all.filter((one): one is Extract<T, Has> => one.given);
const wayOf = ({ ways }: CriticalAnswer, from: string) => ways.find(({ asked }) => asked.from === from)!;

describe('where stops go, before any castle is laid out', () => {
  it('is on floors of their height: low and high share the floors between the ground and the top', () => {
    expect(['ground', 'low', 'high', 'top'].map((height) => floorsOf(height as 'low', 6))).toEqual([[1], [2, 3], [4, 5], [6]]);
    expect([floorsOf('low', 3), floorsOf('high', 3), floorsOf('low', 2), floorsOf('high', 2)]).toEqual([[2], [2], [1], [2]]);
  });

  it('is as near each other as their heights and their climbs allow', () => {
    const fox = [stop('a', 'fox', 'gate hall', 'ground'), stop('b', 'fox', 'library', 'low'), stop('c', 'fox', 'study', 'low'), stop('d', 'fox', 'chapel', 'high')];
    // Up to the first floor for b. To c is up as well, so it is the one above, and d is right over that.
    expect(floorsFor(fox, [way('a', 'b', 'up'), way('b', 'c', 'up'), way('c', 'd', 'up')], 6)).toEqual([1, 2, 3, 4]);
    // With c on the same floor as b, both are on the higher of the low ones, or both on the lower: d is as near.
    const level = floorsFor(fox, [way('a', 'b', 'up'), way('b', 'c', 'level'), way('c', 'd', 'up')], 6);
    expect(level[1]).toBe(level[2]);
  });

  it('is in the order they are passed going up, even for one who goes down', () => {
    const [own] = crewPaths({ stops: [stop('a', 'bat', 'study', 'high'), stop('b', 'bat', 'library', 'low'), stop('c', 'bat', 'kitchen', 'ground')], ways: [way('a', 'b', 'down'), way('b', 'c', 'down')] }, 6);
    expect(own.stops.map(({ stop: { id } }) => id)).toEqual(['c', 'b', 'a']);
    expect([own.startsAtGate, own.endsAtCrown]).toEqual([false, false]);
  });
});

describe('what is dug below a castle built round a critical route', () => {
  it.each([3, 5])('moves none of the ways that were asked for, seed %i', (seed) => {
    const [bare, dug] = [0, 2].map((floorsBelow) => createFloorPlan({ ...DEMO_RECIPE, floorsBelow, criticalRoute: ASK }, seed));
    expect(dug.rooms.filter(({ floor }) => floor < 1).length).toBeGreaterThan(2);
    expect(dug.routes).toEqual(bare.routes);
    expect(dug.critical!.stops).toEqual(bare.critical!.stops);
    expect(dug.critical!.ways).toEqual(bare.critical!.ways);
    const cellsOf = (plan: FloorPlan) => bare.critical!.stops.flatMap((one) => (one.given ? [plan.rooms.find(({ id }) => id === one.room)!.cells] : []));
    expect(cellsOf(dug)).toEqual(cellsOf(bare));
  });
});

describe('a castle built round a critical route', () => {
  let plan: FloorPlan;
  let critical: CriticalAnswer;
  let rooms: Map<string, Room>;
  beforeAll(() => {
    plan = createFloorPlan({ ...DEMO_RECIPE, criticalRoute: ASK }, 3);
    critical = plan.critical!;
    rooms = new Map(plan.rooms.map((room) => [room.id, room]));
  }, 60_000);

  it('has every stop, each in a room of its own that is for what was asked, on a floor of its height', () => {
    expect(critical.stops.map(({ asked }) => asked)).toEqual(ASK.stops);
    const stops = given(critical.stops);
    expect(stops).toHaveLength(6);
    expect(new Set(stops.map(({ room }) => room)).size).toBe(6);
    expect(stops.map(({ room }) => rooms.get(room)!.purpose ?? rooms.get(room)!.kind)).toEqual(['gateHall', 'kitchen', 'library', 'best bedchamber', 'chapel', 'topRoom']);
    for (const { asked, room, floor } of stops) {
      expect(rooms.get(room)!.floor).toBe(floor);
      expect(floorsOf(asked.where.height, 6)).toContain(floor);
    }
  });

  it('has every way, which can be walked from room to room, climbs as it was asked to, and is short', () => {
    expect(critical.ways.map(({ asked }) => asked)).toEqual(ASK.ways);
    const at = roomAt(plan);
    const joined = new Set(gather(walks(plan), (key) => at.get(key)!.id).flatMap(([a, b]) => [`${a} ${b}`, `${b} ${a}`]));
    const own = given(critical.ways);
    expect(own).toHaveLength(4);
    for (const { asked, rooms: passed, passed: count } of own) {
      const ends = [asked.from, asked.to].map((id) => given(critical.stops).find((one) => one.asked.id === id)!);
      expect([passed[0], passed.at(-1)]).toEqual(ends.map(({ room }) => room));
      expect(passed.slice(1).filter((room, i) => !joined.has(`${passed[i]} ${room}`))).toEqual([]);
      expect(Math.sign(ends[1].floor - ends[0].floor)).toBe(asked.climb === 'level' ? 0 : 1);
      expect(count).toBeLessThanOrEqual(asked.mostRooms);
      expect(count).toBeLessThanOrEqual(passed.length - 2);
    }
  });

  it('lists each fork on a way: the door that goes on along it, and doors to other rooms that do not', () => {
    expect(critical.forks.length).toBeGreaterThan(2);
    for (const { way: { from }, room, floor, take, not } of critical.forks) {
      const own = wayOf(critical, from);
      if (!own.given) throw new Error('a fork on a way that was not given');
      const at = own.rooms.indexOf(room);
      expect(take.room).toBe(own.rooms[at + 1]);
      expect(not.length).toBeGreaterThan(0);
      for (const { from: here, room: beyond } of [take, ...not]) {
        expect(rooms.get(room)!.cells).toContain(here);
        expect(rooms.has(beyond)).toBe(true);
      }
      expect(not.map((one) => one.room)).not.toContain(own.rooms[at + 1]);
      expect(floor).toBeGreaterThanOrEqual(rooms.get(room)!.floor);
    }
  });

  it('has its chapel off the way through: two storeys high and with one door', () => {
    const chapel = plan.rooms.find(({ purpose }) => purpose === 'chapel')!;
    expect(chapel.floorsHigh).toBe(2);
    expect(chapel.cells.length).toBeGreaterThanOrEqual(6);
    const doors = plan.openings.filter(({ floor, kind, between }) => floor === chapel.floor && kind !== 'open' && between.some((cell) => chapel.cells.includes(cell)));
    expect(doors).toHaveLength(1);
    const walked = new Set(plan.routes.flat().map(spotKey));
    expect(chapel.cells.some((cell) => walked.has(spotKey({ floor: chapel.floor, cell })))).toBe(false);
  });

  it('is still a castle of its own: as many separate routes as it was asked for, and two rooms in three that no way comes to', () => {
    const at = roomAt(plan);
    const end = (kind: string) => plan.rooms.find((room) => room.kind === kind)!.id;
    expect(countSeparatePaths(gather(walks(plan), (key) => at.get(key)!.id), end('gateHall'), end('topRoom'))).toBe(4);
    const passed = new Set(given(critical.ways).flatMap((one) => one.rooms));
    expect(passed.size).toBeLessThan(plan.rooms.length / 3);
  });

  it('is the same for the same ask and seed', () => {
    expect(createFloorPlan({ ...DEMO_RECIPE, criticalRoute: ASK }, 3)).toEqual(plan);
  });
});

describe('castles for many asks', () => {
  const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  let made: { ask: CriticalRoute; critical: CriticalAnswer; plan: FloorPlan }[];
  beforeAll(() => {
    made = SEEDS.map((seed) => {
      const ask = randomAsk(seed, 1 + (seed % 4));
      const plan = createFloorPlan({ ...DEMO_RECIPE, walkways: 'none', criticalRoute: ask }, seed);
      return { ask, plan, critical: plan.critical! };
    });
  }, 60_000);

  it('answer for everything that was asked, and give nearly all of it, the gate and the crown always', () => {
    for (const { ask, critical } of made) {
      expect(critical.stops.map(({ asked }) => asked)).toEqual(ask.stops);
      expect(critical.ways.map(({ asked }) => asked)).toEqual(ask.ways);
      for (const one of [...critical.stops, ...critical.ways]) if (!one.given) expect(one.why).toMatch(/\.$/);
      expect(critical.stops.filter(({ asked, given: is }) => !is && (asked.purpose === 'gate hall' || asked.purpose === 'crown room'))).toEqual([]);
    }
    // Each way in but the one that needs a passage, whatever else had to go.
    const waysIn = made.flatMap(({ critical }) => critical.stops).filter(({ asked: { wayIn } }) => wayIn && wayIn !== 'underneath');
    expect(waysIn).toHaveLength(9);
    expect(waysIn.filter(({ given: is }) => !is)).toEqual([]);
    const all = made.flatMap(({ critical }) => critical.stops).filter(({ asked: { wayIn } }) => wayIn !== 'underneath');
    expect(all.length).toBeGreaterThan(60);
    expect(given(all).length / all.length).toBeGreaterThan(0.85);
  });

  it('have a way out from where each of the crew stands after every round, by the gate or by the way somebody came in', () => {
    let count = 0;
    for (const { ask, critical, plan } of made) {
      const rooms = new Map(plan.rooms.map((room) => [room.id, room]));
      const at = roomAt(plan);
      const joined = new Set(gather(walks(plan), (key) => at.get(key)!.id).flatMap(([a, b]) => [`${a} ${b}`, `${b} ${a}`]));
      const room = new Map(given(critical.stops).map((one) => [one.asked.id, one.room]));
      const wanted = new Set(ask.stops.filter(({ id, round }) => round !== undefined && room.has(id)).map(({ who, round }) => `${who} ${round}`));
      expect(critical.waysOut.map(({ who, round }) => `${who} ${round}`).sort()).toEqual([...wanted].sort());
      for (const { from, by, who, rooms: passed } of critical.waysOut) {
        count++;
        expect(passed[0]).toBe(room.get(from));
        expect(passed.slice(1).filter((one, i) => !joined.has(`${passed[i]} ${one}`))).toEqual([]);
        if (by === 'gate') expect(rooms.get(passed.at(-1)!)!.kind).toBe('gateHall');
        else if (by === 'over the wall') expect(rooms.get(passed.at(-1)!)!.kind).toBe('wallWalk');
        else expect([by, passed.at(-1)]).toEqual(['from above', room.get(ask.stops.find((one) => one.who === who)!.id)]);
      }
    }
    expect(count).toBeGreaterThan(40);
  });

  it('have short ways: half of those on one floor pass 5 things at most, and half of those one floor up or down 8', () => {
    const passed = (floors: number) => made.flatMap(({ critical }) => given(critical.ways).flatMap(({ asked, passed: count }) => {
      const [from, to] = [asked.from, asked.to].map((id) => given(critical.stops).find((one) => one.asked.id === id)!.floor);
      return Math.abs(from - to) === floors ? [count] : [];
    })).sort((a, b) => a - b);
    for (const [floors, most] of [[0, 5], [1, 8]]) {
      const counts = passed(floors);
      expect(counts.length).toBeGreaterThan(10);
      expect(counts[Math.floor(counts.length / 2)]).toBeLessThanOrEqual(most);
    }
  });

  it('give second ways that share no room with the first, but the one at the only door of a stop', () => {
    let count = 0;
    for (const { critical } of made) {
      for (const { rooms, second } of given(critical.ways)) {
        if (!second?.given) continue;
        count++;
        expect([second.rooms[0], second.rooms.at(-1)]).toEqual([rooms[0], rooms.at(-1)]);
        const shared = second.rooms.slice(1, -1).filter((room) => rooms.slice(1, -1).includes(room));
        expect(shared.filter((room) => room !== rooms[1] && room !== rooms.at(-2))).toEqual([]);
      }
    }
    expect(count).toBeGreaterThan(4);
  });

  it('can be walked all through', () => {
    for (const { plan } of made) {
      const found = walkable(walks(plan), spotKey(plan.gate));
      expect(plan.rooms.filter(({ kind, floor, cells }) => kind !== 'stairwell' && !cells.some((cell) => found.has(spotKey({ floor, cell })))).map(({ id }) => id)).toEqual([]);
    }
  });
});

describe('a way in of their own', () => {
  const IN: CriticalRoute = {
    stops: [
      { ...stop('f1', 'fox', 'way', 'ground', 'must'), wayIn: 'over the wall' }, stop('f2', 'fox', 'kitchen', 'ground'),
      { ...stop('b1', 'bat', 'study', 'high', 'must'), wayIn: 'from above' }, stop('b2', 'bat', 'chapel', 'high'),
      { ...stop('m1', 'mouse', 'way', 'ground', 'must'), wayIn: 'in a chest' }, stop('m2', 'mouse', 'library', 'low'),
      { ...stop('d1', 'dachshund', 'way', 'ground'), wayIn: 'underneath' }, stop('d2', 'dachshund', 'games room', 'low'),
    ],
    ways: [way('f1', 'f2', 'down'), way('b1', 'b2', 'level'), way('m1', 'm2', 'up'), way('d1', 'd2', 'up')],
  };
  let castle: DressedCastle;
  let answer: CriticalAnswer;
  const at = (id: string) => {
    const one = given(answer.stops).find(({ asked }) => asked.id === id)!;
    return { ...one, own: castle.plan.rooms.find((room) => room.id === one.room)! };
  };
  beforeAll(() => {
    castle = dressCastle(createFloorPlan({ ...DEMO_RECIPE, criticalRoute: IN }, 1));
    answer = castle.plan.critical!;
  }, 60_000);

  it('is answered as it was asked, and nobody has to come by the gate', () => {
    expect(answer.stops.map(({ asked }) => asked)).toEqual(IN.stops);
    expect(given(answer.stops).map(({ asked }) => asked.id)).toEqual(['f1', 'f2', 'b1', 'b2', 'm1', 'm2', 'd1', 'd2']);
    const hall = castle.plan.rooms.find(({ kind }) => kind === 'gateHall')!.id;
    expect(given(answer.ways).length).toBeGreaterThan(2);
    // But up from a cellar there is the one stair, wherever it comes up.
    expect(given(answer.ways).filter(({ asked, rooms }) => asked.from !== 'd1' && rooms.includes(hall))).toEqual([]);
  });

  it('over the wall is on the wall-walk, from the side away from the castle, and leads on down', () => {
    const { own, entry, floor } = at('f1');
    expect(own.kind).toBe('wallWalk');
    expect(own.cells).toContain(entry!.cell);
    const out = (cell: string) => Math.hypot(...cell.split(':')[1].split(',').map(Number));
    expect(out(entry!.beyond)).toBeGreaterThan(out(entry!.cell));
    expect(roomAt(castle.plan).has(spotKey({ floor, cell: entry!.beyond }))).toBe(false);
    expect(wayOf(answer, 'f1').given).toBe(true);
  });

  it('from above is by a window of a high room, with nothing but air outside it', () => {
    const { own, entry, floor } = at('b1');
    expect(own.purpose).toBe('study');
    expect(floor).toBeGreaterThan(3);
    expect(roomAt(castle.plan).has(spotKey({ floor, cell: entry!.beyond }))).toBe(false);
    const { sides } = castle.storeys.cells.get(entry!.cell)!;
    const window = castle.windows.find(({ floor: on, cell, side }) => on === floor && cell === entry!.cell && sides[side].beyond === entry!.beyond)!;
    // 1.6 m across.
    expect(window.width).toBeGreaterThan(0.8);
  });

  it('in a chest is into a store room on the ground floor, with a chest in it', () => {
    const { own, floor } = at('m1');
    expect([floor, own.purpose, castle.workRooms.get(own.id)?.use]).toEqual([1, 'store room', 'store room']);
    const { models, pieces } = castle.furnishings;
    expect(pieces.some(({ room, model }) => room === own.id && models[model].kind === 'Chest')).toBe(true);
  });

  it('from underneath is to the cellar that the secret passage leads from, and up to the first stop', () => {
    const { wayUnder } = castle.plan.underground!;
    const { own, entry, floor } = at('d1');
    expect([own.id, floor, entry]).toEqual([wayUnder!.room, 0, { cell: wayUnder!.cell, beyond: wayUnder!.beyond }]);
    expect(['cellar', 'storeRoom', 'crypt']).toContain(own.kind);
    expect(wayOf(answer, 'd1').given).toBe(true);
  });

  it('from underneath is not given where nothing is dug', () => {
    const { stops } = createFloorPlan({ ...DEMO_RECIPE, floorsBelow: 0, criticalRoute: IN }, 1).critical!;
    expect(stops[6]).toEqual({ asked: IN.stops[6], given: false, why: 'The castle has no passage from underneath.' });
  });
});

describe('what a castle cannot give', () => {
  it('is left out, the would likes before the musts, and there is still a castle', () => {
    const PURPOSES = ['kitchen', 'stables', 'library', 'great hall', 'guard room', 'games room', 'study', 'portrait gallery'] as const;
    const full: CriticalRoute = { stops: [stop('s0', 'fox', 'gate hall', 'ground', 'must'), ...PURPOSES.map((purpose, i) => stop(`s${i + 1}`, 'fox', purpose, 'ground', i === 6 ? 'must' : 'would like'))], ways: [] };
    const { stops } = createFloorPlan({ ...DEMO_RECIPE, criticalRoute: full }, 5).critical!;
    expect(stops.find(({ asked }) => asked.purpose === 'study')!.given).toBe(true);
    const not = stops.filter(({ given: is }) => !is);
    expect(not.length).toBeGreaterThan(2);
    for (const one of not) if (!one.given) expect(one.why).toContain('no space');
  });

  it('is whatever is asked by more of the crew than it has paths', () => {
    const three: CriticalRoute = { stops: ['fox', 'bat', 'cat'].map((who, i) => stop(`s${i}`, who, (['library', 'study', 'games room'] as const)[i], 'low')), ways: [] };
    const { stops } = createFloorPlan({ floors: 4, pathsToTopRoom: 2, roomSizes: 'large', criticalRoute: three }, 1).critical!;
    expect(stops[2]).toEqual({ asked: three.stops[2], given: false, why: 'The castle has paths for 2 of the crew only.' });
    expect(given(stops)).toHaveLength(2);
  });

  it('in a mirrored castle, is not given on the other side as well: a stop’s image is a room of another kind', () => {
    const plan = createFloorPlan({ floors: 5, pathsToTopRoom: 4, otherDestinationRooms: 8, symmetry: 'mirror', roomSizes: 'large', criticalRoute: { stops: [stop('a', 'fox', 'library', 'low')], ways: [] } }, 2);
    const [library, ...more] = plan.rooms.filter(({ purpose }) => purpose);
    expect([library.purpose, more.length]).toEqual(['library', 0]);
    const image = library.cells.map((cell) => cell.replace(/(-?\d+),(-?\d+)/, '$2,$1')).sort();
    expect(plan.rooms.find(({ floor, cells }) => floor === library.floor && [...cells].sort().join() === image.join())?.kind).toBe('destinationRoom');
  });
});

describe('an ask that cannot be read', () => {
  it('is refused, saying why', () => {
    expect(criticalRefusals(null)).toEqual([]);
    expect(criticalRefusals(ASK)).toEqual([]);
    expect(criticalRefusals({ stops: [ASK.stops[0], ASK.stops[0]], ways: [] })).toEqual(['Two stops of the critical route are called "s1".']);
    expect(criticalRefusals({ stops: ASK.stops, ways: [way('s1', 's9', 'up')] })).toEqual(['The critical route has a way from "s1" to "s9", and one of them is no stop.']);
    expect(criticalRefusals({ stops: ASK.stops, ways: [way('s1', 's4', 'up')] })).toEqual(['The critical route has a way from "s1" to "s4", which are stops of two of the crew.']);
    expect(criticalRefusals({ stops: [{ ...ASK.stops[1], wayIn: 'by balloon' as 'from above' }], ways: [] })).toEqual(['The critical route\'s stop "s2" is come in to "by balloon", which is no way in.']);
    const rounds = (...all: number[]) => criticalRefusals({ stops: all.map((round, i) => ({ ...stop(`r${i}`, 'fox', 'way', 'low'), round })), ways: [] });
    expect(rounds(1, 1, 2, 3)).toEqual([]);
    expect(rounds(2, 1)).toEqual(['The critical route\'s stop "r1" is in round 1, after one of round 2.']);
    expect(rounds(0)).toEqual(['The critical route\'s stop "r0" is in round 0. Rounds are 1, 2, 3 and so on.']);
    const reading = readRecipe({ criticalRoute: { stops: [{ ...ASK.stops[1], purpose: 'observatory' as 'way' }], ways: [] } });
    expect(reading).toEqual({ ok: false, refusals: ['The critical route\'s stop "s2" is for "observatory", which no room is.'] });
  });
});

describe('the places of an ask', () => {
  const stop = (id: string, who: string): CriticalStop => ({ id, who, purpose: 'way', where: { height: 'low' }, rank: 'would like' });
  const way = (from: string, to: string): CriticalWay => ({ from, to, climb: 'level', mostRooms: 8, rank: 'would like' });
  const asked = (place: object): CriticalRoute => ({
    stops: [stop('d1', 'dachshund'), stop('m1', 'mouse'), stop('m2', 'mouse')], ways: [way('m1', 'm2')],
    places: [{ id: 'p', is: 'crossing', by: [{ who: 'dachshund', at: 'd1' }, { who: 'mouse', from: 'm1', to: 'm2' }], where: { height: 'low' }, least: { squares: [3, 3] }, rank: 'would like', ...place } as CriticalPlace],
  });
  it('are read, with somebody at each of them or on the way through', () => expect(criticalRefusals(asked({}))).toEqual([]));
  it('are kept as the ways in are read', () => expect(withWaysIn(asked({})).places).toEqual(asked({}).places));
  it.each([
    ['another kind', { is: 'ballroom' }, 'is a "ballroom", which no place is'],
    ['nobody', { is: 'great hall', by: [] }, 'has nobody who comes there'],
    ['one alone at a crossing', { by: [{ who: 'mouse', at: 'm1' }] }, 'is a crossing, which takes two of the crew'],
    ['somebody else’s stop', { by: [{ who: 'mouse', at: 'd1' }, { who: 'dachshund', at: 'd1' }] }, 'is to have mouse\'s stop "d1", and there is none'],
    ['a way that nobody has', { by: [{ who: 'mouse', from: 'm2', to: 'm1' }, { who: 'dachshund', at: 'd1' }] }, 'is on mouse\'s way from "m2" to "m1", and there is none'],
    ['no height', { where: {} }, 'has no height: "ground", "low", "high" or "top"'],
    ['no squares', { least: { squares: [3, 0] } }, 'asks for less than nothing: its squares are two whole numbers, and its height is one'],
  ])('are refused with %s', (_, change, why) => expect(criticalRefusals(asked(change))).toEqual([`The critical route's place "p" ${why}.`]));
  it('are refused by one name twice', () => {
    const { places, ...rest } = asked({});
    expect(criticalRefusals({ ...rest, places: [...places!, ...places!] })).toEqual(['Two places of the critical route are called "p".']);
  });
});

describe('the rooms that were asked for, once they are furnished', () => {
  let castle: DressedCastle;
  const FULL: CriticalRoute = {
    stops: [stop('s1', 'fox', 'kitchen', 'ground'), stop('s2', 'fox', 'library', 'low'), stop('s3', 'fox', 'guard room', 'high'),
      stop('s4', 'bat', 'portrait gallery', 'low'), stop('s5', 'bat', 'study', 'low'), stop('s6', 'bat', 'chapel', 'high'), stop('s7', 'mouse', 'games room', 'low'), stop('s8', 'mouse', 'bath room', 'high')],
    ways: [],
  };
  beforeAll(() => { castle = dressCastle(createFloorPlan({ ...DEMO_RECIPE, criticalRoute: FULL }, 4)); }, 60_000);

  it('are what they were asked to be, by what stands in them, and no other room of the castle is', () => {
    const names = nameRooms(castle);
    const stops = given(castle.plan.critical!.stops);
    expect(stops).toHaveLength(8);
    expect(stops.map(({ room }) => names.get(room)!.short)).toEqual(['kitchen', 'library', 'guard room', 'portrait gallery', 'study', 'chapel', 'games room', 'bath room']);
    expect(stops.filter(({ room }) => !names.get(room)!.isOnlyShort).map(({ asked }) => asked.purpose)).toEqual([]);
  });
});
