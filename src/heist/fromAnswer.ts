// The plan told from what a castle gave of its heist's ask (`plan.critical`, docs/CRITICAL_ROUTE.md), by making and not by
// searching: each beat in the room that was given, by the way that was given. What was not given is dropped, and the plan
// says so.
import { propsOf } from '../castle/features';
import { overlaps, type Footprint } from '../castle/footprint';
import { isTimber } from '../castle/drawnBridges';
import type { DressedCastle } from '../castle/dressCastle';
import type { Level } from '../player/level';
import type { CriticalAnswer, Passage, PassageTaken } from '../floorplan/floorPlan';
import { prizeRoomOf } from '../floorplan/strongroom';
import { findPathToAny, pathLength, reachable, type NavGraph } from '../guards/navigation';
import type { CrewName, HeistStop } from './ask';
import { beatIn, type Walker } from './beatMaker';
import { kindOf } from './beats';
import { hatchOf } from './dinner';
import { middlesOf } from './between';
import { goesUpLift } from './liftLink';
import { FRESH, freshWay, oldOf, roomsWalked } from './freshWay';
import { beginsWhereNew } from './goingOn';
import { linesAlong } from './guide';
import { heldIn, type Held } from './jail';
import { vaultDoor } from './vault';
import { toFamilysVault } from './vaultStop';
import { HEIST } from './measures';
import { metres } from '../scale';
import { doorOf } from './links';
import type { Beat, Plan, PlanPlaceShared, PlanRoute, Start, WayOut } from './plan';
import { marksOf, nameRooms, ONLY_WAYS, type NamedRoom } from './places';
import { signsFor } from './signs';
import { gatePlace, placesIn, routeBy, routeTo } from './route';
import { KINDS_OF } from './ways';

/** A plan told from what a castle gave of an ask; the stops dropped, and what else of the ask it could not keep, in words. */
export interface ToldPlan { plan: Plan; dropped: string[]; unkept: string[] }

/** The heist hands its own stops to the castle, which hands them back as they were. */
const askedOf = (one: CriticalAnswer['stops'][number]) => one.asked as HeistStop;
/** Half of what is clear in the middle of a square that nothing stands on. */
const CLEAR = 0.59;
/** Whoever begins a way elsewhere than the castle thought, as at the window they climbed to or where another ended, goes by a passage of theirs if it makes the way no longer than this many times. */
const WORTH_GOING_ROUND = 1.5;
/** Bat's rope is gone by where it saves so much of the walk, and that share of it. */
const ROPE_SAVES = { least: metres(10), share: 0.1 } as const;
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
 * where each of them starts, if not where `startsOf` has them; `flies`, who comes in from the sky, wherever the others are; `hasRope`, that Bat strings the castle's rope in his first scene (batRope.ts), for whoever comes after. The graph must be cleared of furniture (`clearJoins`).
 */
export function planFromAnswer(dressed: DressedCastle, whole: NavGraph, level: Level, starts: Start[] = startsOf(dressed, whole), flies?: CrewName, hasRope = false): ToldPlan | undefined {
  const { gate, seed } = dressed.storeys.plan;
  const critical = toFamilysVault(dressed.storeys.plan);
  if (!critical) return undefined;
  const names = nameRooms(dressed);
  // What is walled up is no way until Dog has a way through it.
  const { walled } = whole;
  const graph: { -readonly [Of in keyof NavGraph]: NavGraph[Of] } = { ...whole };
  const setWalled = (isWalled: boolean) => { graph.walled = isWalled ? walled : undefined; };
  const atGate = gatePlace(graph, gate);
  const inside = reachable(graph, atGate);
  const making = { graph, level, names, storeys: dressed.storeys, marks: marksOf(dressed), inside };
  const crownRoom: string | undefined = prizeRoomOf(dressed.storeys.plan);
  /** No way before the crown's own beat leads through its room, if there is another; nor through the top room of a castle that was asked for that, and is told of its vault. */
  const kept = new Set([crownRoom, ...(critical === dressed.storeys.plan.critical ? [] : [dressed.storeys.plan.rooms.find(({ kind }) => kind === 'topRoom')?.id])]);
  const crownPlaces = new Set(graph.room.flatMap((room, id) => (room !== undefined && kept.has(room) ? [id] : [])));
  const [dropped, unkept]: string[][] = [[], []];
  for (const one of critical.stops) if (!one.given) (askedOf(one).wayIn ? unkept : dropped).push(`${askedOf(one).who}'s ${askedOf(one).wayIn ?? askedOf(one).purpose}: ${one.why}`);

  const { frees } = dressed.storeys.plan.recipe;
  const isShort = dressed.storeys.plan.recipe.shortWalks > 0;
  const askedRoom = ({ id }: HeistStop) => critical.stops.flatMap((one) => (one.given && one.asked.id === id ? [one.room] : []))[0];
  const walkers = new Map<CrewName, Walker>(starts.map(({ who, node }) => [who, { at: node, stepBack: 0, hour: HEIST.firstHour }]));
  const beats: Beat[] = [];
  /** Whether the way to a stop is to lead through a place that was asked for, or to it where another of them comes too, and does. */
  const isForPlace = (stop: string) => (critical.places ?? []).some((one) => one.given && one.asked.by.some((use) => ('to' in use ? use.to === stop : one.asked.by.length > 1 && use.at === stop)));
  /** The beat of each stop that has one. */
  const beatOf = new Map<string, number>();
  const waysOut: WayOut[] = [];
  /** Whoever has just played, as their beat left them. */
  let before: Walker | undefined;
  /** With its walks to be short: the hall where a guard will wait for his dinner once somebody has been in the kitchen (dinner.ts), which is as good as new then. */
  const hatch = isShort ? hatchOf(dressed) : undefined;
  const waitedIn = hatch && { hall: hatch.part.room, from: hatch.machine.parts.find(({ kind }) => kind === 'lever')?.room };
  /** Every place that somebody's way has gone through so far. */
  const walked = new Set<number>();
  /** From the second round on, the rooms that have been walked: a way goes round them if it can. The hall where a guard waits by then is as good as new. */
  const old = (round: number | undefined) => (round !== undefined && round > 1 ? roomsWalked(graph, walked, new Set(waitedIn?.hall ? [waitedIn.hall] : [])) : new Set<string>());
  /** Never instead of the wall that Dog has broken since, for that is something new there. */
  const fresher = (from: number, ends: readonly number[], avoid: ReadonlySet<number> | undefined, round: number | undefined, shortest: PlanRoute | undefined) => (shortest?.path.includes(walled ?? -1) ? shortest : freshWay(graph, from, ends, avoid, old(round), shortest));
  let hour = HEIST.firstHour;
  /**
   * Where the friend is freed first (the recipe's `freesFirst`), that is all of the first round, and what the castle was asked
   * for before the jail is played first in the next: the castle is the one that the heist would have had, and only the order
   * of play is another. The friend, just out, plays those (#161, X241).
   */
  const isMoved = ({ round, purpose }: HeistStop) => dressed.storeys.plan.recipe.freesFirst > 0 && frees !== null && round === 1 && purpose !== 'dungeon';
  const roundOf = (stop: HeistStop): number => (isMoved(stop) ? 2 : stop.round!);
  const unmoved = critical.stops.filter((one) => !askedOf(one).wayIn);
  const moved = unmoved.filter((one) => isMoved(askedOf(one)));
  const staying = unmoved.filter((one) => !moved.includes(one));
  const firstOfNext = staying.findIndex((one) => roundOf(askedOf(one)) === 2);
  const played = moved.length && firstOfNext >= 0 ? [...staying.slice(0, firstOfNext), ...moved, ...staying.slice(firstOfNext)] : unmoved;
  const rounds = [...new Set(played.map((one) => roundOf(askedOf(one))))].sort((a, b) => a - b);
  for (const round of rounds) {
    for (const one of played) {
      // What was before the jail is the friend's, who has just been let out: the castle's own stops, their mouseholes among them, are as they were asked for (lookOuts.ts).
      const stop = { ...askedOf(one), round: roundOf(askedOf(one)), ...(isMoved(askedOf(one)) && frees && { playedBy: frees }) };
      if (!one.given || stop.round !== round) continue;
      // Whoever has only just been sprung goes on from the jail; if they have not been, it is the other's after all.
      // And if the castle had no place for the stop that was to be theirs, or no way to it, the first that it did have is: nobody is let out for nothing (#161).
      const isLeftOut = frees && walkers.has(frees) && round > 1 && !played.some((own, i) => i >= played.indexOf(one) && own.given && askedOf(own).playedBy === frees) && beats.every((beat) => beat.who !== frees);
      const theirs = isLeftOut ? frees : stop.playedBy;
      const who = theirs && walkers.has(theirs) ? theirs : stop.who;
      const own = walkers.get(who);
      const isBroken = beats.some(({ route }) => route.path.includes(walled!));
      setWalled(!isBroken && who !== 'dachshund');
      // Whoever goes on with a new round begins where the last one ended, so that nobody walks again what has just been walked.
      const isGathered = before !== undefined && beats.at(-1)!.round !== round && !(who === flies && beats.every((beat) => beat.who !== who));
      const walker = own && isGathered ? { ...own, at: before!.at, stepBack: before!.stepBack } : own;
      const place = names.get(one.room);
      const inKitchen = walker && stop.purpose === 'great hall' && stop.thing ? kitchenBeat(stop, who, { ...walker, hour }, place, isGathered) : undefined;
      if (inKitchen) {
        unkept.push(`the ${stop.thing!.toLowerCase()} in the great hall: it is in the kitchen`);
        beatOf.set(stop.id, beats.length);
        beats.push(inKitchen.beat);
        for (const id of inKitchen.beat.route.path) walked.add(id);
        walkers.set(who, before = inKitchen.walker);
        hour = inKitchen.walker.hour;
        continue;
      }
      if (!walker || !place?.landmark) {
        dropped.push(`${stop.who}'s ${stop.purpose}: ${walker ? 'nothing there tells it from another room' : `${who} has nowhere to start`}`);
        continue;
      }
      const hasThing = stop.thing !== undefined && place.source?.kind === stop.thing;
      if (stop.thing && !hasThing) unkept.push(`the ${stop.thing.toLowerCase()} in the ${stop.purpose}: it has none`);
      const friend = stop.purpose === 'dungeon' && frees ? friendIn(frees, who, place, walker) : undefined;
      let whole = tryBeat(stop, who, place, { ...walker, hour }, hasThing, friend, isGathered);
      // With their walks to be short they keep together: whoever is next goes on from where the last one is, if that is nearer.
      const beside = isShort && !isGathered && before && beats.at(-1)?.who !== who && own?.at !== before.at ? { ...walker, at: before.at, stepBack: before.stepBack, hour } : undefined;
      const nearer = beside && tryBeat(stop, who, place, beside, hasThing, friend, true);
      // But not at the cost of a way of their own, along a ledge or inside the walls, nor of one that is to lead by some place of the castle's, such as the lift.
      const isNearer = nearer !== undefined && (!whole || (!whole.beat.route.stretches && !isForPlace(stop.id) && nearer.beat.route.length < whole.beat.route.length));
      if (isNearer) whole = nearer;
      // A scene of a later round begins where its way becomes new to the player, who has walked the rest as somebody else.
      const from = whole && round > 1 && beats.length && beats.at(-1)!.who !== who && (isGathered || beats.some((other) => other.who === who)) && !whole.beat.route.stretches && !goesUpLift(graph, dressed.storeys, whole.beat.route.path) ? beginsWhereNew(graph, whole.beat.route.path, waitedIn && beats.some(({ where, round: own }) => own === round && where.room === waitedIn.from) ? new Set([...walked].filter((id) => graph.room[id] !== waitedIn.hall)) : walked) : undefined;
      let beat = (from !== undefined && tryBeat(stop, who, place, { at: from, stepBack: 0, hour }, hasThing, friend, isGathered)) || whole;
      const half = beat && isShort ? halfway(stop, who, beat.beat, from === undefined ? (isNearer ? beside! : { ...walker, hour }) : { at: from, stepBack: 0, hour }) : undefined;
      if (half) {
        beats.push(half.first.beat);
        for (const id of half.first.beat.route.path) walked.add(id);
        hour = half.first.walker.hour;
        beat = half.then;
      }
      if (!beat) {
        dropped.push(`${stop.who}'s ${stop.purpose}: no way there can be walked`);
        continue;
      }
      beatOf.set(stop.id, beats.length);
      beats.push(beat.beat);
      for (const id of beat.beat.route.path) walked.add(id);
      walkers.set(who, before = beat.walker);
      if (friend) walkers.set(friend.who, { ...beat.walker });
      hour = beat.walker.hour;
    }
    setWalled(!beats.some(({ route }) => route.path.includes(walled!)));
    for (const { who, by, where } of starts) waysOut.push(wayOut(who, by, where.room, round));
  }

  /**
   * With its walks to be short, a long one as two beats: as far as a room about in its middle that is known by something in
   * it, and on from there, so that each can have something happen on it (between.ts). Undefined where there is no such room.
   */
  function halfway(stop: HeistStop, who: CrewName, { route, friend }: Beat, walker: Walker): { first: NonNullable<ReturnType<typeof beatIn>>; then: NonNullable<ReturnType<typeof beatIn>> } | undefined {
    if (route.length < HEIST.longWalk || route.stretches) return undefined;
    const others = new Set([waitedIn?.hall, ...played.flatMap((one) => (one.given ? [one.room] : []))]);
    const rooms = middlesOf({ route, friend, where: { room: '', floor: 0 } }, graph).filter(({ room, leaves }) => { const own = names.get(room); return own?.landmark && !ONLY_WAYS.has(own.kind) && !others.has(room) && leaves < route.length * HEIST.half; });
    for (const { room } of rooms) {
      const first = beatIn(making, walker, names.get(room)!, 'walk', who, (ends) => fresher(walker.at, ends, crownPlaces, stop.round, routeTo(graph, walker.at, ends, crownPlaces)), stop.round);
      if (!first) continue;
      const place = names.get(stop.purpose === 'crown room' || stop.purpose === 'strongroom' ? crownRoom! : askedRoom(stop))!;
      const hasThing = stop.thing !== undefined && place.source?.kind === stop.thing;
      const then = tryBeat(stop, who, place, first.walker, hasThing, stop.purpose === 'dungeon' && frees ? friendIn(frees, who, place, first.walker) : undefined, true);
      // Not where it would go back the way it came, nor much further in all.
      if (then && then.beat.kind !== 'walk' && first.beat.route.length + then.beat.route.length < route.length * 1.15) return { first: { ...first, beat: { ...first.beat, isHalfway: true } }, then };
    }
    return undefined;
  }

  /** What a hall has no place for, or only one that nobody can reach, is on another table of the great kitchen under it, and the scene is there. */
  function kitchenBeat(stop: HeistStop, who: CrewName, walker: Walker, hall: NamedRoom | undefined, isGathered: boolean): ReturnType<typeof beatIn> {
    const kitchen = [...names.values()].find(({ spare }) => spare);
    if (!kitchen || (hall?.landmark && hall.source?.kind === stop.thing && beatIn(making, walker, hall, 'pick up', who, (ends) => routeTo(graph, walker.at, ends, crownPlaces), stop.round))) return undefined;
    // The way that was given to the hall is no way to the kitchen.
    for (const table of kitchen.spare!) {
      const made = tryBeat({ ...stop, id: 'kitchen', purpose: 'kitchen' }, who, { ...kitchen, source: { kind: stop.thing!, ...table } }, walker, true, undefined, isGathered);
      if (made?.beat.kind === 'pick up') return made;
    }
    return undefined;
  }

  /** Whoever is locked up, in the cell whose door is seen best from where one comes in, and how much further it is by way of the keys. */
  function friendIn(who: CrewName, by: CrewName, place: NamedRoom, walker: Walker): Held | undefined {
    const inRoom = placesIn(graph, place.room, inside);
    const come = routeTo(graph, walker.at, inRoom, crownPlaces)?.path.at(-1);
    return come === undefined ? undefined : heldIn({ graph, dressed, level, inRoom, come, who, by, game: { round: starts.length > 2 ? 2 : 1, seed: seed * 31 + 11 } });
  }

  /** The graph's place in a doorway. */
  function wayAt(floor: number, [[ax, ay], [bx, by]]: NonNullable<Passage['past']>): number {
    return graph.kind.findIndex((kind, id) => kind === 'way' && graph.floor[id] === floor && Math.hypot(graph.x[id] - (ax + bx) / 2, graph.y[id] - (ay + by) / 2) < 0.01);
  }

  /** The passages that are a way of their own; those round a door are taken where the way comes to it (`roundDoor`). */
  function ownStretches(stretches: readonly PassageTaken[] | undefined): PassageTaken[] | undefined {
    const own = stretches?.filter(({ passage }) => !dressed.plan.passages?.some(({ id, past }) => id === passage && past));
    return own?.length ? own : undefined;
  }

  /**
   * The same way by a ledge of the castle's, where it comes to the door that the ledge goes round: out at one window and in at
   * the other, to the door, which is barred on that side, and on from there. Not where somebody has been through it already.
   */
  function roundDoor(who: CrewName, route: PlanRoute | undefined): PlanRoute | undefined {
    if (!route || route.stretches || !KINDS_OF[who].includes('balanced')) return route;
    const { path } = route;
    for (const { passage } of dressed.ledges) {
      const { past, from } = dressed.plan.passages!.find(({ id }) => id === passage)!;
      const at = path.indexOf(wayAt(from.floor, past!));
      if (at < 1 || at + 1 >= path.length || beats.some((beat) => beat.route.path.includes(path[at]))) continue;
      const taken: PassageTaken = { kind: 'balanced', passage, after: 0, ...(graph.room[path[at - 1]] === from.room ? {} : { isBackwards: true }) };
      const by = routeBy(graph, path[0], [taken], [path[at + 1]], new Set([path[at], ...(graph.room[path.at(-1)!] === crownRoom ? [] : crownPlaces)]), true);
      if (!by) continue;
      const whole = [...by.path, ...path.slice(at + 2)];
      const stretches = [...by.stretches!];
      const last = stretches.at(-1)!;
      if (whole.length > by.path.length) stretches.splice(last.kind === 'walked' ? -1 : stretches.length, last.kind === 'walked' ? 1 : 0, { kind: 'walked', from: last.kind === 'walked' ? last.from : last.to, to: whole.length - 1 });
      const rooms = whole.reduce<string[]>((all, id) => (graph.room[id] && all.at(-1) !== graph.room[id] ? [...all, graph.room[id]] : all), []);
      return { path: whole, length: pathLength(graph, whole), through: rooms.slice(1, -1), stretches };
    }
    return route;
  }

  /** By Bat's rope, once he has strung it and where that is much the shorter way: out at one window and in at the other. */
  function byRope(who: CrewName, route: PlanRoute | undefined, ends: readonly number[], mayPassCrown: boolean): PlanRoute | undefined {
    const { ropeway } = dressed;
    if (!route || route.stretches || !hasRope || !ropeway || !KINDS_OF[who].includes('balanced') || !beats.some((beat) => beat.who === 'bat')) return route;
    const ways = [false, true].map((isBackwards) => routeBy(graph, route.path[0], [{ kind: 'balanced', passage: ropeway.passage.id, after: 0, ...(isBackwards && { isBackwards: true }) }], ends, mayPassCrown ? undefined : crownPlaces));
    const best = ways.flatMap((way) => (way ? [way] : [])).sort((a, b) => a.length - b.length)[0];
    return best && best.length < route.length - Math.max(ROPE_SAVES.least, route.length * ROPE_SAVES.share) ? best : route;
  }

  /** Whether a way goes over a bridge that Bat may have been to: that is walked then by his rope, and no ledge is on it besides. */
  function comesToBridge({ path }: PlanRoute): boolean {
    return dressed.plan.recipe.highBridges > 0 && beats.some(({ who }) => who === 'bat') && path.some((id) => graph.kind[id] === 'cell' && isTimber(dressed.drawnBridges, graph.floor[id], graph.cell[id] ?? undefined));
  }

  function tryBeat(stop: HeistStop, who: CrewName, place: NamedRoom, walker: Walker, hasThing: boolean, friend?: Held, isGathered = false): ReturnType<typeof beatIn> {
    const by = (walked: Parameters<typeof beatIn>[5]) => { const find: typeof walked = (ends) => { const route = walked(ends); return route && who === 'fox' && comesToBridge(route) ? route : roundDoor(who, byRope(who, route, ends, place.room === crownRoom)); }; return (friend ? beatIn(making, walker, place, 'spring', who, find, stop.round, friend) : hasThing ? beatIn(making, walker, place, 'pick up', who, find, stop.round) : undefined)
      ?? beatIn(making, walker, place, 'walk', who, find, stop.round); };
    const shortest = (ends: number[]) => routeTo(graph, walker.at, ends, place.room === crownRoom ? undefined : crownPlaces);
    // The way given from their way in is no use to one who came in elsewhere: the dressing chooses the window climbed to.
    const isElsewhere = (from: string) => played.every((one) => one.asked.id !== from) && !critical!.stops.some((one) => one.given && one.asked.id === from && one.room === graph.room[walker.at]);
    // Nor to one who goes on from where another has just been.
    const way = isGathered ? undefined : critical!.ways.find(({ asked }) => asked.to === stop.id && !isElsewhere(asked.from));
    let made: ReturnType<typeof by>;
    // They still go by the passages of it, unless that is much longer than to walk.
    const theirs = way ? undefined : critical!.ways.find(({ asked }) => asked.to === stop.id);
    if (theirs?.given && ownStretches(theirs.stretches)) {
      const stretches = ownStretches(theirs.stretches)!;
      made = by((ends) => routeBy(graph, walker.at, stretches, ends, crownPlaces));
      const walked = by(shortest);
      if (made && walked && made.beat.route.length > walked.beat.route.length * WORTH_GOING_ROUND) made = undefined;
      if (!made) unkept.push(`${stop.who}'s way to the ${stop.purpose}: it is walked, for its ${stretches.map(({ kind }) => kind).join(' and ')} stretch is too far from where they begin`);
    }
    if (way?.given) {
      const allowed = new Set(way.rooms);
      const outside = new Set(graph.room.flatMap((room, id) => (room && !allowed.has(room) ? [id] : [])));
      const stretches = ownStretches(way.stretches);
      if (stretches) made = by((ends) => routeBy(graph, walker.at, stretches, ends, outside, true));
      if (stretches && !made) unkept.push(`${stop.who}'s way to the ${stop.purpose}: it is walked, for its ${stretches.map(({ kind }) => kind).join(' and ')} stretch cannot be got to`);
      for (const { kind, why } of way.without ?? []) unkept.push(`a ${kind} stretch on ${stop.who}'s way to the ${stop.purpose}: ${why}`);
      made ??= by((ends) => routeTo(graph, walker.at, ends, outside, true));
      if (!made) unkept.push(`${stop.who}'s way to the ${stop.purpose}: the one given cannot be walked`);
    } else if (way && !way.given) unkept.push(`${stop.who}'s way to the ${stop.purpose}: ${way.why}`);
    made ??= by(shortest);
    // Not back through rooms that somebody has walked, where there is another way about as good.
    const { path = [], stretches } = made?.beat.route ?? {};
    if (made && !stretches && !isForPlace(stop.id) && oldOf(graph, path, old(stop.round)) >= FRESH.spares) made = by((ends) => fresher(walker.at, ends, place.room === crownRoom ? undefined : crownPlaces, stop.round, { ...made!.beat.route, length: pathLength(graph, path) })) ?? made;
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

  /** The cells of a room that nothing solid stands on, as it has been furnished: a square of 2.4 m in the middle of each, and the way from each to the next. */
  function clearIn(room: string): string[] {
    const { floor, cells } = dressed.storeys.plan.rooms.find(({ id }) => id === room)!;
    const solid = propsOf(dressed).flatMap(({ props }) => props.pieces.flatMap(({ room: own, at: [x, y, z], facing, block }): Footprint[] => {
      if (own !== room || !block || z > (floor - 1) * 2 + 0.5) return [];
      const [fx, fy, middle] = [Math.cos(facing), Math.sin(facing), (block.from + block.to) / 2];
      return [{ at: [x + fx * middle, y + fy * middle], run: [-fy, fx], long: block.width / 2, wide: (block.to - block.from) / 2 }];
    }));
    return cells.filter((id) => {
      const { centre: [x, y], sides } = dressed.storeys.cells.get(id)!;
      const [{ from, to, length }] = [...sides].sort((a, b) => b.length - a.length);
      const square: Footprint = { at: [x, y], run: [(to[0] - from[0]) / length, (to[1] - from[1]) / length], long: CLEAR, wide: CLEAR };
      return !solid.some((one) => overlaps(square, one));
    });
  }

  /** The most cells of a room, joined to each other, that no beat's way and no way out goes over. */
  function asideIn(room: string): string[] {
    const { floor, cells } = dressed.storeys.plan.rooms.find(({ id }) => id === room)!;
    const over = new Set([...beats, ...waysOut].flatMap(({ route }) => route.path.flatMap((id) => (graph.floor[id] === floor ? [dressed.storeys.cellAt(graph.x[id], graph.y[id])] : []))));
    const left = new Set(cells.filter((cell) => !over.has(cell)));
    const groups: string[][] = [];
    for (const first of left) {
      const group = [first];
      left.delete(first);
      for (const cell of group) for (const { beyond } of dressed.storeys.cells.get(cell)!.sides) if (beyond !== undefined && left.delete(beyond)) group.push(beyond);
      groups.push(group);
    }
    return groups.sort((a, b) => b.length - a.length)[0] ?? [];
  }

  // A crossing is in the plan only if the beats go there, whatever the castle gave: the ways walked can turn out otherwise.
  const places = (critical.places ?? []).flatMap((one): PlanPlaceShared[] => {
    if (!one.given) {
      unkept.push(`the ${one.asked.is} of ${one.asked.by.map(({ who }) => who).join(' and ')}: ${one.why}`);
      return [];
    }
    const [room] = one.rooms;
    const by = one.asked.by.map((use) => {
      const beat = beatOf.get('at' in use ? use.at : use.to) ?? -1;
      // Whoever was sprung plays a beat on the way of the one whose stop it was to be.
      return { who: beats[beat]?.who ?? (use.who as CrewName), beat, endsThere: 'at' in use };
    });
    const isThere = by.every(({ beat, endsThere }, i) => beat >= 0 && (i === 0 || beat > by[i - 1].beat) && (endsThere ? beats[beat].where.room === room : beats[beat].route.path.some((id) => graph.room[id] === room)));
    const lookout = beats.findIndex(({ who, where }) => who === one.asked.overlookedBy && one.offers.overlookedFrom.includes(where.room));
    if (one.asked.overlookedBy && lookout < 0) unkept.push(`${one.asked.overlookedBy} to look down into ${room}: no gallery there has a door from a room of theirs`);
    const overlooked = lookout < 0 ? {} : { overlooked: { who: beats[lookout].who, room: beats[lookout].where.room, beat: lookout } };
    if (isThere) return [{ id: one.asked.id, is: one.asked.is, room, floor: one.floor, by, offers: one.offers, aside: asideIn(room), ...(one.asked.wants?.isClear ? { clear: clearIn(room) } : {}), ...overlooked }];
    unkept.push(`the ${one.asked.is} in ${room}: a beat goes round it`);
    return [];
  });

  // The signs are hung for the ways as they turned out, and then the ways are told again with them.
  const guide = { graph, storeys: dressed.storeys, names, marks: making.marks };
  const signs = signsFor(dressed, guide, level, beats.map(({ route }) => route), seed);
  const signed = { ...guide, marks: marksOf(dressed, signs) };
  for (const beat of beats) beat.stages = linesAlong(signed, beat.route, kindOf(beat.kind).act(names.get(beat.where.room)!, beat.item, beat.friend)).map(({ room, words }) => ({ room, words }));
  const friend = beats.find((beat) => beat.friend)?.friend?.who;
  // The doors that ledges go round, each opened by the beat that does, for the next that goes through it.
  const doors = [...vaultDoor(dressed, beats), ...beats.flatMap(({ route: { path, stretches = [] } }, i) => stretches.flatMap(({ passage, to }) => {
    const own = passage === undefined ? undefined : dressed.plan.passages!.find(({ id }) => id === passage);
    if (!own?.past) return [];
    const way = wayAt(own.from.floor, own.past);
    const inTo = graph.room[path[to]];
    const next = beats.findIndex((beat, k) => k > i && beat.route.path.includes(way));
    return [doorOf(graph, { way, from: inTo === own.to.room ? own.from.room : own.to.room, to: inTo, opening: { edge: own.past } }, i, next < 0 ? i : next)];
  }))];
  return { plan: { seed, crew: starts.map(({ who }) => who), ...(friend ? { friend } : {}), beats, starts, signs, ...(doors.length ? { doors } : {}), ...(critical.places ? { places } : {}), waysOut }, dropped, unkept };
}
