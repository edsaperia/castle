// The plan told from what a castle gave of its heist's ask (`plan.critical`, docs/CRITICAL_ROUTE.md), by making and not by
// searching: each beat in the room that was given, by the way that was given. What was not given is dropped, and the plan
// says so.
import type { DressedCastle } from '../castle/dressCastle';
import type { Level } from '../player/level';
import type { CriticalAnswer } from '../floorplan/floorPlan';
import { findPathToAny, reachable, type NavGraph, type Solid } from '../guards/navigation';
import type { CrewName, HeistStop } from './ask';
import { beatIn, type Walker } from './beatMaker';
import { kindOf } from './beats';
import { linesAlong } from './guide';
import { HEIST } from './measures';
import type { Beat, Plan, Start, WayOut } from './plan';
import { marksOf, nameRooms, type NamedRoom } from './places';
import { signsFor } from './signs';
import { gatePlace, placesIn, routeTo } from './route';

/** A plan told from what a castle gave of an ask; the stops dropped, and what else of the ask it could not keep, in words. */
export interface ToldPlan { plan: Plan; dropped: string[]; unkept: string[] }

/** The heist hands its own stops to the castle, which hands them back as they were. */
const askedOf = (one: CriticalAnswer['stops'][number]) => one.asked as HeistStop;
const yawTo = (dx: number, dy: number) => Math.atan2(-dx, dy);
/** The height of a place's floor; the start of a flight for one on a stair. */
const heightAt = (graph: NavGraph, id: number) => (Number.isNaN(graph.height[id]) ? (graph.floor[id] - 1) * 2 : graph.height[id]);

/** How far from their first stop one starts who has no way in, in grid units: 30 m. */
const NEARBY = 15;

/**
 * Where each of the crew is when the heist begins: at their way in, inside. One whose way in the castle has not got (from
 * underneath, where there is no secret passage) starts in a room on the ground floor, not far from their first stop.
 */
export function startsOf(dressed: DressedCastle, graph: NavGraph): Start[] {
  // As the dressing has the plan: an open stairwell is one room there.
  const { critical, gate } = dressed.storeys.plan;
  const stops = critical?.stops ?? [];
  const atGate = gatePlace(graph, gate);
  const inside = reachable(graph, atGate);
  const roomsTaken = new Set(stops.flatMap((one) => (one.given ? [one.room] : [])));
  const centre = (cell: string) => dressed.storeys.cells.get(cell)!.centre;
  return stops.flatMap((one): Start[] => {
    const { wayIn, who } = askedOf(one);
    if (!wayIn) return [];
    const next = stops.find((other) => other.given && !askedOf(other).wayIn && askedOf(other).who === who);
    const towards = next?.given ? placesIn(graph, next.room, inside) : [];
    let node: number | undefined;
    // The window that is climbed to is chosen as the castle is dressed, and need not be the one its plan gave.
    const climbTo = wayIn === 'by a window' ? dressed.climbTo : undefined;
    const entry = climbTo ? { cell: climbTo.cell, beyond: climbTo.way[0].cell } : one.given ? one.entry : undefined;
    if (climbTo) node = placesIn(graph, climbTo.room, inside).find((id) => graph.cell[id] === climbTo.cell);
    if (node === undefined && one.given) {
      const own = placesIn(graph, one.room, inside);
      // Else where the most ways meet, clear of the walls, so that they are seen and not only their back wall.
      node = own.find((id) => graph.cell[id] === entry?.cell) ?? [...own].sort((a, b) => graph.next[b].length - graph.next[a].length || a - b)[0];
    }
    if (node === undefined) {
      const far = (id: number) => (towards.length ? Math.abs((routeTo(graph, id, towards)?.length ?? Infinity) - NEARBY) : 0);
      const rooms = dressed.storeys.plan.rooms.filter(({ id, floor, kind }) => floor === 1 && (kind === 'chamber' || kind === 'destinationRoom' || kind === 'corridor') && !roomsTaken.has(id));
      const spots = rooms.flatMap(({ id }) => placesIn(graph, id, inside).slice(0, 1)).map((id) => ({ id, far: far(id) }));
      // A castle too small for that has its gate hall at least.
      node = spots.sort((a, b) => a.far - b.far || a.id - b.id)[0]?.id ?? atGate;
    }
    if (node < 0) return [];
    const room = graph.room[node];
    const [x, y] = [graph.x[node], graph.y[node]];
    // In from the open air, or to where they leave the room.
    let ahead: readonly [number, number] = [0, 1];
    if (entry && graph.cell[node] === entry.cell && dressed.storeys.cells.has(entry.beyond)) {
      const [ox, oy] = centre(entry.beyond);
      ahead = [x - ox, y - oy];
    } else {
      const path = towards.length ? findPathToAny(graph, node, new Set(towards)) : undefined;
      const door = path?.find((id) => graph.room[id] !== room) ?? path?.at(-1);
      if (door !== undefined && door !== node) ahead = [graph.x[door] - x, graph.y[door] - y];
    }
    return [{ who, by: wayIn, where: { room, floor: graph.floor[node] }, node, at: { x, y: heightAt(graph, node), z: -y }, yaw: yawTo(...ahead) }];
  });
}

/**
 * The plan of the heist that a castle was built round: a beat at each stop given, in the order of play, each by the way
 * given when there is one (kept to its rooms) and else by the shortest. A stop not given is dropped, and so is its beat;
 * the plan says so. Undefined if the castle was built round none. `starts` is
 * where each of them starts, if not where `startsOf` has them. The graph must be cleared of furniture (`clearJoins`).
 */
export function planFromAnswer(dressed: DressedCastle, graph: NavGraph, level: Solid & Pick<Level, 'cast'>, starts: Start[] = startsOf(dressed, graph)): ToldPlan | undefined {
  const { critical, gate, seed } = dressed.storeys.plan;
  if (!critical) return undefined;
  const names = nameRooms(dressed);
  const atGate = gatePlace(graph, gate);
  const inside = reachable(graph, atGate);
  const making = { graph, level, names, storeys: dressed.storeys, marks: marksOf(dressed), inside };
  const crownRoom = [...names.values()].find(({ kind }) => kind === 'topRoom')?.room;
  /** No way before the crown's own beat leads through its room, if there is another. */
  const crownPlaces = new Set(graph.room.flatMap((room, id) => (room !== undefined && room === crownRoom ? [id] : [])));
  const [dropped, unkept]: string[][] = [[], []];
  for (const one of critical.stops) if (!one.given) (askedOf(one).wayIn ? unkept : dropped).push(`${askedOf(one).who}'s ${askedOf(one).wayIn ?? askedOf(one).purpose}: ${one.why}`);

  const walkers = new Map<CrewName, Walker>(starts.map(({ who, node }) => [who, { at: node, stepBack: 0, hour: HEIST.firstHour }]));
  const beats: Beat[] = [];
  const waysOut: WayOut[] = [];
  let hour = HEIST.firstHour;
  const played = critical.stops.filter((one) => !askedOf(one).wayIn);
  const rounds = [...new Set(played.map((one) => one.asked.round!))];
  for (const round of rounds) {
    for (const one of played) {
      const stop = askedOf(one);
      if (!one.given || stop.round !== round) continue;
      const walker = walkers.get(stop.who);
      const place = names.get(one.room);
      if (!walker || !place?.landmark) {
        dropped.push(`${stop.who}'s ${stop.purpose}: ${walker ? 'nothing there tells it from another room' : `${stop.who} has nowhere to start`}`);
        continue;
      }
      const hasThing = stop.thing !== undefined && place.source?.kind === stop.thing;
      if (stop.thing && !hasThing) unkept.push(`the ${stop.thing.toLowerCase()} in the ${stop.purpose}: it has none`);
      const beat = tryBeat(stop, place, { ...walker, hour }, hasThing);
      if (!beat) {
        dropped.push(`${stop.who}'s ${stop.purpose}: no way there can be walked`);
        continue;
      }
      beats.push(beat.beat);
      walkers.set(stop.who, beat.walker);
      hour = beat.walker.hour;
    }
    for (const { who, by, where } of starts) waysOut.push(wayOut(who, by, where.room, round));
  }

  function tryBeat(stop: HeistStop, place: NamedRoom, walker: Walker, hasThing: boolean): ReturnType<typeof beatIn> {
    const by = (find: Parameters<typeof beatIn>[5]) => (hasThing ? beatIn(making, walker, place, 'pick up', stop.who, find, stop.round) : undefined)
      ?? beatIn(making, walker, place, 'walk', stop.who, find, stop.round);
    const shortest = (ends: number[]) => routeTo(graph, walker.at, ends, place.kind === 'topRoom' ? undefined : crownPlaces);
    // The way given from their way in is no use to one who came in elsewhere: the dressing chooses the window climbed to.
    const isElsewhere = (from: string) => played.every((one) => one.asked.id !== from) && !critical!.stops.some((one) => one.given && one.asked.id === from && one.room === graph.room[walker.at]);
    const way = critical!.ways.find(({ asked }) => asked.to === stop.id && !isElsewhere(asked.from));
    let made: ReturnType<typeof by>;
    if (way?.given) {
      const allowed = new Set(way.rooms);
      const outside = new Set(graph.room.flatMap((room, id) => (room && !allowed.has(room) ? [id] : [])));
      made = by((ends) => routeTo(graph, walker.at, ends, outside, true));
      if (!made) unkept.push(`${stop.who}'s way to the ${stop.purpose}: the one given cannot be walked`);
    } else if (way && !way.given) unkept.push(`${stop.who}'s way to the ${stop.purpose}: ${way.why}`);
    made ??= by(shortest);
    if (hasThing && made?.beat.kind === 'walk') unkept.push(`the ${stop.thing!.toLowerCase()} in the ${stop.purpose}: it cannot be reached`);
    return made;
  }

  /** The way out the castle gives from this one's last stop so far; for one who has done nothing yet, the way they came. */
  function wayOut(who: CrewName, by: Start['by'], startRoom: string, round: number): WayOut {
    const from = walkers.get(who)!.at;
    const given = critical!.waysOut.filter((one) => one.who === who && one.round <= round && beats.some((beat) => beat.who === who)).at(-1);
    // One goes out at the window that was climbed to, or wherever the climb did come in, and not at the one its plan gave.
    const out = given && given.by !== 'by a window' ? given : { by, rooms: [startRoom] };
    const start = starts.find(({ where, by: own }) => own === out.by && where.room === out.rooms.at(-1));
    const end = out.by === 'gate' ? atGate : start?.node;
    const route = routeTo(graph, from, end !== undefined ? [end] : placesIn(graph, out.rooms.at(-1)!, inside), crownPlaces)
      ?? routeTo(graph, from, [atGate])!;
    return { who, round, by: out.by, route, target: Math.round(route.length / HEIST.pace) };
  }

  // The signs are hung for the ways as they turned out, and then the ways are told again with them.
  const guide = { graph, storeys: dressed.storeys, names, marks: making.marks };
  const signs = signsFor(dressed, guide, level, beats.map(({ route }) => route), seed);
  const signed = { ...guide, marks: marksOf(dressed, signs) };
  for (const beat of beats) beat.stages = linesAlong(signed, beat.route, kindOf(beat.kind).act(names.get(beat.where.room)!, beat.item)).map(({ room, words }) => ({ room, words }));
  return { plan: { seed, crew: starts.map(({ who }) => who), beats, starts, signs, waysOut }, dropped, unkept };
}
