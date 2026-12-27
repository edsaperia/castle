// The heist written first, and the castle asked for what it needs (ask.ts): Ed, 2026-12-27, "The heist decides the
// critical route(s), the generator fills in the rest."
//
// - `writeAsk`: from a seed, the stops, the ways between each of the crew's stops, and the signs at their forks.
// - `answerFromCastle`: a stand-in for the floor plan builder that will build castles round an ask (issue #94, part B):
//   what one of today's castles already gives of it, read from its rooms, so that the rest can be tried now.
// - `planFromAnswer`: the plan told from the answer, by making and not by searching: each beat in the room given, by the
//   way given. What was not given is dropped, and the plan says so.
import type { DressedCastle } from '../castle/dressCastle';
import { reachable, type NavGraph, type Solid } from '../guards/navigation';
import { createRng } from '../rng';
import type { CrewName, Given, HeistAnswer, HeistAsk, Rank, Sign, Stop, StopPurpose, Way, Whereabouts } from './ask';
import { beatIn, type Walker } from './beatMaker';
import { HEIST } from './measures';
import type { Beat, Plan } from './plan';
import { nameRooms, type NamedRoom } from './places';
import { placesIn, routeTo } from './route';
import { roomMap, roomsOf } from './stages';

/** The rooms a beat may ask for, and what can be picked up in each, as places.ts reads them. */
const PURPOSES: readonly StopPurpose[] = ['kitchen', 'chapel', 'library', 'great hall', 'stables', 'guard room', 'games room', 'study', 'bath room', 'portrait gallery', 'best bedchamber'];
const THINGS: Partial<Record<StopPurpose, Stop['thing']>> = {
  kitchen: { kind: 'Goblet', on: 'Work table' }, chapel: { kind: 'Candlestick', on: 'Altar' }, 'great hall': { kind: 'Goblet', on: 'Trestle table' },
  library: { kind: 'Book', on: 'Reading table' }, 'games room': { kind: 'Chess king', on: 'Chess table' }, study: { kind: 'Book', on: 'Desk' },
};
const SIGN_KINDS: readonly Sign['kind'][] = ['tapestry', 'shields', 'banners', 'statue', 'painting'];
const SUBJECTS: Record<Sign['kind'], readonly string[]> = {
  tapestry: ['a hunt', 'a siege', 'a unicorn'], shields: ['the first house', 'the second house', 'the third house'],
  banners: ['the first house', 'the second house', 'the third house'], statue: ['a knight', 'a lion', 'a saint'], painting: ['a ship', 'a horse', 'a city'],
};
const CREW: readonly CrewName[] = ['fox', 'bat', 'mouse', 'dachshund', 'cat'];
const HEIGHTS: readonly Whereabouts['height'][] = ['ground', 'low', 'high', 'top'];
/** Things passed at most between two stops on one floor, and for each floor climbed, as the floor plan gives them (#106). */
const MOST_LEVEL = 8;
const MOST_PER_FLOOR = 13;
/** Paths to the top room in the demo's castles: no more of the crew than that (#106). */
const DEMO_PATHS = 4;

/**
 * What a heist asks of a castle, from its seed: `crewSize` of them, but no more than the castle has `paths` to its top
 * room; about six beats in all, the crown last.
 */
export function writeAsk(seed: number, crewSize = 1, paths = DEMO_PATHS): HeistAsk {
  const rng = createRng((seed * 104_729) ^ 0x5a17);
  const crew = CREW.slice(0, Math.max(1, Math.min(CREW.length, paths, crewSize)));
  const pool = [...PURPOSES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const beats = pool.slice(0, HEIST.beats - 1);
  const stops: Stop[] = [];
  let n = 0;
  const id = () => `s${++n}`;
  stops.push({ id: id(), who: crew[0], purpose: 'gate hall', where: { height: 'ground', near: 'gate' }, isOnly: true, rank: 'must' });
  // Each of the crew after the first waits somewhere low until the picture first cuts to them.
  const started = new Set([crew[0]]);
  let things = 0;
  beats.forEach((purpose, i) => {
    const who = crew[i % crew.length];
    if (!started.has(who)) {
      started.add(who);
      stops.push({ id: id(), who, isStart: true, purpose: 'court', where: { height: 'ground' }, isOnly: false, rank: 'would like' });
    }
    // Higher the further on, so that the heist climbs towards the crown.
    const height = HEIGHTS[Math.min(2, Math.floor((i * 3) / beats.length))];
    const thing = things < 2 && THINGS[purpose] && rng() < 0.6 ? THINGS[purpose] : undefined;
    if (thing) things++;
    stops.push({ id: id(), who, purpose, where: { height, near: 'the stop before' }, isOnly: true, ...(thing ? { thing } : {}), rank: 'would like' });
  });
  stops.push({ id: id(), who: crew[(beats.length) % crew.length], purpose: 'crown room', where: { height: 'top', near: 'crown' }, isOnly: true, thing: { kind: 'Crown', on: 'its stand' }, rank: 'must' });
  // A way from each of the crew's stops to their next.
  const ways: Way[] = [];
  for (const who of crew) {
    const own = stops.filter((stop) => stop.who === who || (who === crew[0] && stop.purpose === 'gate hall'));
    for (let i = 1; i < own.length; i++) {
      const [from, to] = [own[i - 1], own[i]];
      const [a, b] = [HEIGHTS.indexOf(from.where.height), HEIGHTS.indexOf(to.where.height)];
      // A height class apart is taken as a floor climbed: the floor plan resolves heights to floors, and says.
      ways.push({ from: from.id, to: to.id, climb: b > a ? 'up' : b < a ? 'down' : 'level', mostRooms: a === b ? MOST_LEVEL : MOST_PER_FLOOR * Math.abs(b - a), rank: to.rank });
    }
  }
  // At each way's forks, a true sign and a false one: the same kind, telling different things.
  const signs: Sign[] = ways.flatMap(({ from, to }, i): Sign[] => {
    const kind = SIGN_KINDS[i % SIGN_KINDS.length];
    const [trueOne, falseOne] = [SUBJECTS[kind][i % 3], SUBJECTS[kind][(i + 1) % 3]];
    return [
      { way: { from, to }, isTrue: true, kind, subject: trueOne, rank: 'would like' },
      { way: { from, to }, isTrue: false, kind, subject: falseOne, rank: 'would like' },
    ];
  });
  return { seed, crew, stops, ways, signs };
}

/** The floor a height asks for in a castle whose top room is on `top`: the ground floor, low, high or the top. */
function floorsFor(height: Whereabouts['height'], top: number): number[] {
  const middle = Math.max(2, Math.ceil(top / 2));
  if (height === 'ground') return [1];
  if (height === 'top') return [top];
  const low = Array.from({ length: Math.max(0, middle - 1) }, (_, i) => i + 2);
  const high = Array.from({ length: Math.max(0, top - middle - 1) }, (_, i) => middle + i + 1);
  return height === 'low' ? low : high;
}

/**
 * What one of today's castles gives of an ask, read from its rooms: a stand-in for the floor plan builder, which will
 * build the castle round the ask instead. A stop is given a room of its purpose that the words can name alone, on the
 * floor asked for if there is one, else the nearest floor; a way, if the walk between the two is short enough and climbs
 * as asked. No signs are given: the castle's dressing places none yet.
 */
export function answerFromCastle(ask: HeistAsk, dressed: DressedCastle, graph: NavGraph): HeistAnswer {
  const names = nameRooms(dressed);
  const top = [...names.values()].find(({ kind }) => kind === 'topRoom')?.floor ?? dressed.plan.floors.length;
  const gate = graph.cell.findIndex((cell, id) => cell === dressed.plan.gate.cell && graph.floor[id] === dressed.plan.gate.floor && graph.kind[id] === 'cell');
  const inside = gate < 0 ? new Set<number>() : reachable(graph, gate);
  const taken = new Set<string>();
  const roomOf = new Map<string, NamedRoom>();
  const crownPlaces = crownPlacesOf(graph, names);

  const stops = ask.stops.map((stop): HeistAnswer['stops'][number] => {
    const fits = [...names.values()].filter((place) => !taken.has(place.room) && placesIn(graph, place.room, inside).length > 0
      && (stop.purpose === 'crown room' ? place.kind === 'topRoom' : stop.purpose === 'gate hall' ? place.kind === 'gateHall' : stop.purpose === 'court' ? place.kind === 'courtyard' : place.short === stop.purpose)
      && (!stop.isOnly || place.isOnly || place.kind === 'gateHall'));
    if (!fits.length) return { asked: stop, given: false, why: `no ${stop.purpose}${stop.isOnly ? ' that the words can name alone' : ''} can be got to` };
    const wanted = floorsFor(stop.where.height, top);
    const far = (place: NamedRoom) => Math.min(...wanted.map((floor) => Math.abs(floor - place.floor)), 99);
    const place = [...fits].sort((a, b) => far(a) - far(b))[0];
    taken.add(place.room);
    roomOf.set(stop.id, place);
    return { asked: stop, given: true, rooms: [place.room], floor: place.floor };
  });

  const ways = ask.ways.map((way): Given<Way> => {
    const [from, to] = [roomOf.get(way.from), roomOf.get(way.to)];
    if (!from || !to) return { asked: way, given: false, why: 'a stop at one end was not given' };
    const starts = way.from === ask.stops[0].id && gate >= 0 ? [gate] : placesIn(graph, from.room, inside);
    const route = starts.length ? routeTo(graph, starts[0], placesIn(graph, to.room, inside), to.kind === 'topRoom' ? undefined : crownPlaces) : undefined;
    if (!route) return { asked: way, given: false, why: 'no way between the two can be walked' };
    const rooms = roomsOf(graph, route);
    if (rooms.length - 2 > way.mostRooms) return { asked: way, given: false, why: `the way passes ${rooms.length - 2} rooms, more than ${way.mostRooms}` };
    const climb = to.floor > from.floor ? 'up' : to.floor < from.floor ? 'down' : 'level';
    if (climb !== way.climb) return { asked: way, given: false, why: `the way goes ${climb}, not ${way.climb}` };
    return { asked: way, given: true, rooms };
  });

  // The second part, once furnished: each thing, if the room given has one of that kind to take.
  const things = ask.stops.flatMap((stop): HeistAnswer['things'] => {
    if (!stop.thing) return [];
    const asked = { stop: stop.id, thing: stop.thing };
    const place = roomOf.get(stop.id);
    if (!place) return [{ asked, given: false, why: 'the stop was not given' }];
    if (place.source?.kind !== stop.thing.kind) return [{ asked, given: false, why: `no ${stop.thing.kind.toLowerCase()} to take in the ${stop.purpose}` }];
    return [{ asked, given: true, rooms: [place.room] }];
  });
  const signs = ask.signs.map((sign): Given<Sign> => ({ asked: sign, given: false, why: 'the dressing places no signs yet' }));
  return { stops, ways, things, signs };
}

/** A plan told from what a castle gave of an ask; the stops dropped, and what else of the ask it could not keep, in words. */
export interface ToldPlan { plan: Plan; dropped: string[]; unkept: string[] }

/** The places of the crown room, which no way leads through before the crown's beat. */
function crownPlacesOf(graph: NavGraph, names: ReadonlyMap<string, NamedRoom>): Set<number> {
  const crown = [...names.values()].find(({ kind }) => kind === 'topRoom')?.room;
  return new Set(crown ? graph.room.flatMap((room, id) => (room === crown ? [id] : [])) : []);
}

const rankOrder: Record<Rank, number> = { 'would like': 0, must: 1 };

/**
 * The plan from a castle's answer: a beat at each stop given, in the order of play, each by the way given when there is
 * one (kept to its rooms) and else by the shortest. A stop not given is dropped, and so is its beat; the plan says so.
 * The graph must be cleared of furniture (`clearJoins`).
 */
export function planFromAnswer(ask: HeistAsk, answer: HeistAnswer, dressed: DressedCastle, graph: NavGraph, level: Solid): ToldPlan {
  const names = nameRooms(dressed);
  const map = roomMap(dressed.storeys);
  const gate = graph.cell.findIndex((cell, id) => cell === dressed.plan.gate.cell && graph.floor[id] === dressed.plan.gate.floor && graph.kind[id] === 'cell');
  const inside = gate < 0 ? new Set<number>() : reachable(graph, gate);
  const making = { graph, level, names, map, inside };
  const crownPlaces = crownPlacesOf(graph, names);
  const [dropped, unkept]: string[][] = [[], []];
  for (const thing of answer.things) if (!thing.given && answer.stops.some((one) => one.asked.id === thing.asked.stop && one.given)) unkept.push(`the ${thing.asked.thing.kind.toLowerCase()}: ${thing.why}`);
  for (const way of answer.ways) if (!way.given && answer.stops.some((one) => one.asked.id === way.asked.to && one.given)) unkept.push(`the way to the ${answer.stops.find((one) => one.asked.id === way.asked.to)!.asked.purpose}: ${way.why}`);
  // Lowest rank first, in the words of what was dropped.
  const notGiven = [...answer.stops].filter((one) => !one.given).sort((a, b) => rankOrder[a.asked.rank] - rankOrder[b.asked.rank]);
  for (const one of notGiven) if (!one.given) dropped.push(`${one.asked.purpose}: ${one.why}`);

  const walkers = new Map<CrewName, Walker>();
  const beats: Beat[] = [];
  let hour = HEIST.firstHour;
  for (const given of answer.stops) {
    const stop = given.asked;
    if (!given.given) continue;
    const place = names.get(given.rooms[0])!;
    const nodes = placesIn(graph, place.room, inside);
    // The first stop of each of the crew is where they start: the gate hall's gate, or where they wait.
    if (!walkers.has(stop.who)) {
      const at = stop.purpose === 'gate hall' && gate >= 0 ? gate : nodes[0];
      if (at !== undefined) walkers.set(stop.who, { at, stepBack: 0, hour });
      if (stop.purpose === 'gate hall' || stop.isStart) continue;
    }
    const walker = walkers.get(stop.who);
    if (!walker) continue;
    // By the way given, kept to its rooms, if there is one and it can be walked; else the shortest, round the crown room.
    const way = answer.ways.find(({ asked }) => asked.to === stop.id);
    const thing = answer.things.find(({ asked }) => asked.stop === stop.id);
    const kindName = thing?.given ? 'pick up' : 'walk';
    const by = (find: (ends: number[]) => ReturnType<typeof routeTo>) => beatIn(making, { ...walker, hour }, place, kindName, stop.who, find)
      ?? (kindName === 'pick up' ? beatIn(making, { ...walker, hour }, place, 'walk', stop.who, find) : undefined);
    const shortest = (ends: number[]) => routeTo(graph, walker.at, ends, place.kind === 'topRoom' ? undefined : crownPlaces);
    let made: ReturnType<typeof by>;
    if (way?.given) {
      const allowed = new Set(way.rooms);
      const outside = new Set(graph.room.flatMap((room, id) => (room && !allowed.has(room) ? [id] : [])));
      made = by((ends) => routeTo(graph, walker.at, ends, outside, true));
      if (!made) {
        made = by(shortest);
        if (made) unkept.push(`the way to the ${stop.purpose}: the way given cannot be walked from where the beat before ended`);
      }
    } else made = by(shortest);
    if (!made) {
      dropped.push(`${stop.purpose}: no way there can be walked`);
      continue;
    }
    if (kindName === 'pick up' && made.beat.kind === 'walk') unkept.push(`the ${stop.thing!.kind.toLowerCase()} in the ${stop.purpose}: it cannot be reached`);
    beats.push(made.beat);
    walkers.set(stop.who, made.walker);
    hour = made.walker.hour;
  }
  return { plan: { seed: ask.seed, crew: ask.crew, beats }, dropped, unkept };
}
