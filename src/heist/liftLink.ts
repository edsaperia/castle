// The lift found stuck (docs/MACHINES.md, *The lift found stuck*): the star clock that drives it has stopped, so it stands at
// its head. Before the one of the crew whose way goes up its whole stairwell, Mouse has a scene of her own: up by another
// stair, to set the clock's train going. Then the lift comes down for them. Left undone, there are the stairs. Plain data.
import { isDriven, carriersIn, standLift } from '../castle/machines/lift';
import { liftPlaceOf } from '../castle/machines/liftPlace';
import { trainIn, trainOf, trainPlace } from '../castle/machines/clockTrain';
import { aboutOf, heightOf } from '../castle/carriers';
import { standBeside } from '../castle/rideShot';
import { isRoom, type Storeys } from '../castle/storeys';
import type { DressedCastle } from '../castle/dressCastle';
import { pathLength, type NavGraph } from '../guards/navigation';
import { COGS } from '../minigames/cogs/measures';
import type { LaidCogs } from '../minigames/cogs/onPage';
import type { Level } from '../player/level';
import { metres } from '../scale';
import { kindOf } from './beats';
import { isGathered } from './goingOn';
import { linesAlong, sideFrom, type Guide } from './guide';
import { LIFT_LINES, liftWords } from './liftWords';
import { HEIST, ROUNDS } from './measures';
import type { Beat, Plan, PlanRoute } from './plan';
import { relinked, renumbered } from './renumber';
import { isVault } from './vault';
import { isTimber } from '../castle/drawnBridges';
import { isByRope, withRopeKept, type BatRope } from './batRope';
import type { BatFlight } from './batFlight';
import type { OpenCastle } from '../castle/createCastle';
import { routeTo } from './route';

/** What the lift's going leaves for whoever rides it, and how much longer the stairs take, in seconds. */
export const LIFT_GOES = 'lift goes';
const SLOWER = 20;
/** Mouse goes round by another stair up to so far, 180 m; where that is further, she takes the one that the lift goes up in. */
const ROUND = metres(180);
/** But nobody walks so far with nothing on the way: her scene begins no further from its end than this, 40 m. */
const LONGEST = metres(40);
/** The clockwork begins as she comes so near to where she stands at it. */
const NEAR = metres(1.6);

const roomsOf = (graph: NavGraph, path: readonly number[]) => path.reduce<string[]>((all, id) => (graph.room[id] && all.at(-1) !== graph.room[id] ? [...all, graph.room[id]] : all), []);
const routeOf = (graph: NavGraph, path: number[]): PlanRoute => ({ path, length: pathLength(graph, path), through: roomsOf(graph, path).slice(1, -1) });

/** Which beat goes up a lift's stairwell from its foot to its head, and by whom, if any does: not Mouse's, nor Bat's, who has wings, and not a way out. */
export function riderIn({ beats }: Pick<Plan, 'beats'>, graph: NavGraph, room: string, { from, to }: { readonly from: number; readonly to: number }): number {
  return beats.findIndex(({ who, kind, route: { path } }) => who !== 'mouse' && who !== 'bat' && kind !== 'out' && isUp(graph, path, room, from, to));
}
function isUp(graph: NavGraph, path: readonly number[], room: string, from: number, to: number): boolean {
  const own = path.filter((id) => graph.room[id] === room);
  return own.length > 0 && graph.floor[own[0]] === from && graph.floor[own.at(-1)!] === to;
}
/** Whether a way goes up a stairwell past the landing on a floor: from the one below to the one above. */
export function risesThrough(graph: NavGraph, path: readonly number[], room: string, floor: number): boolean {
  const own = path.filter((id) => graph.room[id] === room).map((id) => graph.floor[id]);
  return own.length > 0 && own[0] < floor && own.at(-1)! > floor;
}
/** Whether a way goes up a castle's lift, which is then to be come to at its foot (`fromAnswer.ts`). */
export function goesUpLift(graph: NavGraph, storeys: Storeys, path: readonly number[]): boolean {
  const place = liftPlaceOf(storeys.plan);
  const room = place && storeys.at(place.well.from, place.shaft);
  return isRoom(room) && isUp(graph, path, room.id, place!.well.from, place!.well.to);
}

/** The end of a way that is longer than so much: from the first place that somebody can be put down at, no further than that from its end. */
export function endOfWay(graph: NavGraph, route: PlanRoute, most: number): PlanRoute {
  if (route.length <= most) return route;
  const { path } = route;
  const from = path.findIndex((id, i) => pathLength(graph, path.slice(i)) <= most && graph.kind[id] === 'cell' && graph.room[id] !== undefined && !Number.isNaN(graph.height[id]));
  return from <= 0 || from >= path.length - 1 ? route : routeOf(graph, path.slice(from));
}

/**
 * Which beat her scene goes before: the rider's own, or where Mouse has the one before that, the last of another's that
 * comes after another's. For between two scenes of one player there is no cut, and she would walk all the way.
 */
export function comesBefore({ beats }: Pick<Plan, 'beats'>, rider: number): number {
  for (let i = rider; i > 0; i--) if (beats[i - 1].who !== 'mouse' && beats[i].who !== 'mouse' && !isGathered({ beats }, i)) return i;
  return rider;
}

/**
 * The plan with that scene (`withLift`), which leaves alone the bridge that Bat is to string his rope over: where her shortest way
 * goes by it, she has another; and with none, it is as it was.
 */
export function withLiftKept(plan: Plan, guide: Guide, { dressed, level }: Pick<OpenCastle, 'dressed' | 'level'>, way: BatFlight | BatRope | undefined): Plan {
  const kept = (bridge?: string) => withRopeKept(plan, withLift(plan, guide, dressed, level, bridge), way, dressed, guide.graph);
  const own = kept();
  return own === plan && isByRope(way) && way.bridge !== undefined ? kept(way.bridge) : own;
}

/** The plan with a scene of Mouse's to set the lift going, before the one who rides it; as it was, where there is none to put in. She keeps off a high bridge, by its name, if she can. */
export function withLift(plan: Plan, guide: Guide, dressed: DressedCastle, level: Level, bridge?: string): Plan {
  const { graph, storeys } = guide;
  const place = liftPlaceOf(storeys.plan);
  const part = trainIn(dressed.machines);
  const shaft = place && storeys.at(place.well.from, place.shaft);
  if (!place || !part || !isRoom(shaft) || !plan.crew.includes('mouse')) return plan;
  const { well } = place;
  const rides = riderIn(plan, graph, shaft.id, well);
  if (rides < 1) return plan;
  const at = comesBefore(plan, rides);
  const [rider, before] = [plan.beats[rides], plan.beats[at - 1]];
  // Whoever begins a round goes on from where the last one ended, and nobody has a scene between.
  if (isGathered(plan, at)) return plan;
  const last = plan.beats.slice(0, at).filter(({ who }) => who === 'mouse').at(-1);
  const from = last ? last.route.path.at(-1) : plan.starts?.find(({ who }) => who === 'mouse')?.node;
  const bench = trainPlace(level, part);
  if (from === undefined || !bench) return plan;

  // The topmost landing: the deck beside it, where the clock is, is no place of the graph.
  const isAtHead = (id: number) => graph.room[id] === shaft.id && graph.floor[id] === well.to && graph.kind[id] === 'cell';
  const heads = graph.room.flatMap((_, id) => (isAtHead(id) ? [id] : []));
  const its = dressed.drawnBridges.filter(({ name }) => name === bridge);
  const over = graph.cell.flatMap((cell, id) => (graph.kind[id] === 'cell' && isTimber(its, graph.floor[id], cell ?? undefined) ? [id] : []));
  const off = new Set(over);
  const stairs = new Set([...over, ...graph.room.flatMap((room, id) => (room === shaft.id && !isAtHead(id) ? [id] : []))]);
  // Walked on from another scene of hers it is the shortest way, whichever stair that is.
  const goesOn = before.who === 'mouse';
  const round = goesOn ? undefined : routeTo(graph, from, heads, stairs, true);
  const whole = round && round.length <= ROUND ? round : routeTo(graph, from, heads, off);
  if (!whole || whole.path.length < 2) return plan;
  const route = goesOn ? whole : endOfWay(graph, whole, LONGEST);

  const { works } = trainOf(part);
  const [carrier] = carriersIn(dressed);
  const seen = carrier && standBeside(level, carrier);
  const laid: LaidCogs = { place: bench, works, part, ...(seen && { lift: { carrier, from: seen } }) };
  const { x, y, z } = part.at;
  const own: Beat = {
    kind: 'mend', who: 'mouse', round: plan.beats[at].round, ...(route.path[0] !== from && { isCut: true as const }), where: { room: shaft.id, floor: well.to }, hour: before.hour, route,
    target: Math.round(route.length / HEIST.pace + HEIST.allowance.mend * (before.round ? ROUNDS[before.round - 1].allowance : 1)) + COGS[works.round].par,
    game: { name: 'cogs', round: works.round, seed: works.seed, room: shaft.id, laid, isRough: true, from: { ...bench.stand, within: NEAR, isAnyWay: true } },
    needs: [], leaves: [LIFT_GOES], slower: {}, words: 'Up to the star clock at the head of the stairs, and set it going, for it drives the lift.',
    stages: linesAlong(guide, route, kindOf('mend').act(guide.names.get(shaft.id)!, undefined)).map(({ room, words }) => ({ room, words })), named: { rooms: route.through, landmark: 'the star clock' },
    links: [{ words: liftWords('mouse', rider.who, plan.seed + rides), for: rider.who, kind: 'lift', beat: rides + 1, at: { x, y, z } }],
  };

  const later = (i: number) => (i >= at ? i + 1 : i);
  const beats = plan.beats.map((beat, i): Beat => ({
    ...beat, ...(beat.links && { links: relinked(beat.links, later) }),
    ...(i === rides && { needs: [...beat.needs, LIFT_GOES], slower: { ...beat.slower, [LIFT_GOES]: SLOWER } }),
  }));
  beats.splice(at, 0, own);
  const end = route.path.at(-1)!;
  // Her next beat goes on from there, by no longer a way than it was, but where that begins a round, and so begins where the last one ended.
  const next = beats.findIndex(({ who }, i) => i > at && who === 'mouse');
  if (next > 0 && !isGathered({ beats }, next) && !beats[next].route.stretches) {
    const beat = beats[next];
    const back = routeTo(graph, end, [beat.route.path[0]], off);
    const onward = back && routeTo(graph, end, [beat.route.path.at(-1)!], off);
    const there = guide.names.get(beat.where.room);
    if (onward && there) {
      // The last steps to a thing are no part of the path.
      const steps = beat.route.length - pathLength(graph, beat.route.path);
      const own = endOfWay(graph, onward, Math.max(LONGEST, beat.route.length - steps));
      const on = { ...own, length: own.length + steps };
      beats[next] = { ...beat, route: on, target: Math.max(1, beat.target + Math.round((on.length - beat.route.length) / HEIST.pace)), stages: linesAlong(guide, on, kindOf(beat.kind).act(there, beat.item, beat.friend)).map(({ room, words }) => ({ room, words })) };
    }
  }
  const waysOut = plan.waysOut?.map((way) => {
    const latest = beats.filter(({ who, round }) => who === way.who && (round ?? 1) <= way.round).at(-1);
    const out = latest === own ? routeTo(graph, end, [way.route.path.at(-1)!]) : undefined;
    return out ? { ...way, route: routeOf(graph, out.path), target: Math.round(out.length / HEIST.pace) } : way;
  });
  return {
    ...plan, beats, ...(waysOut && { waysOut }), ...renumbered(plan, later),
    // The clock that she sets going opens the strongroom, too, for whoever goes in there after.
    ...(plan.doors && { doors: renumbered(plan, later).doors!.map((door) => (isVault(door) && storeys.plan.recipe.strongroom === 'clock' && door.for > at ? { ...door, by: at } : door)) }),
  };
}

/** Whether a plan has somebody set the lift going: then it stands at its head from the heist's start. */
export const isLiftStuck = ({ beats }: Pick<Plan, 'beats'>): boolean => beats.some(({ leaves }) => leaves.includes(LIFT_GOES));
export function standForHeist(plan: Pick<Plan, 'beats'>, dressed: DressedCastle): void {
  standLift(dressed, isLiftStuck(plan) ? 1 : 0);
}

/** What is said to Mouse once she is at the head of the stairs, for her way ends on the landing there: on which side the clock is, as she steps off. Told once: play.ts keeps it as it was. */
export function lineAtClock({ kind, game }: Pick<Beat, 'kind' | 'game'>, room: string | undefined, player: { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number }): string | undefined {
  const part = (game?.laid as LaidCogs | undefined)?.part;
  if (kind !== 'mend' || !part || !game?.from || room !== game.room || Math.abs(player.y - game.from.y) > metres(1)) return undefined;
  return `The star clock, ${sideFrom({ x: player.x, y: -player.z, facing: player.yaw, as: 'off' }, { x: part.at.x, y: -part.at.z })}.`;
}

/** He is spoken of from so far under his landing to so far over it, while he is in the picture. */
const PASSING = [metres(-1.6), metres(1.2)] as const;

/** What is said to whoever is to ride it, while they are at its foot or on it; nothing while it stands still for want of its clock. */
export function lineAtLift({ needs, onStairs }: Pick<Beat, 'needs' | 'onStairs'>, dressed: DressedCastle, room: string | undefined, player: { readonly x: number; readonly y: number; readonly z: number }): string | undefined {
  if (!needs.includes(LIFT_GOES) || !isDriven(dressed)) return undefined;
  const [carrier] = carriersIn(dressed);
  const place = liftPlaceOf(dressed.storeys.plan);
  const own = place && dressed.storeys.at(place.well.from, place.shaft);
  if (!carrier || !isRoom(own) || room !== own.id) return undefined;
  const { isOn, isUnder } = aboutOf(carrier, player);
  if (isOn) {
    const under = onStairs ? player.y - onStairs.watch.guards[0].posts[0].y : NaN;
    return carrier.ride.moved >= 1 ? undefined : under > PASSING[0] && under < PASSING[1] ? LIFT_LINES.past : LIFT_LINES.rides;
  }
  // It waits for whoever stands there, and would wait for ever.
  if (isUnder) return LIFT_LINES.under;
  // Whoever has begun on the stairs goes by them.
  if (player.y > carrier.at.y + metres(1)) return undefined;
  return heightOf(carrier) - carrier.at.y < metres(0.3) ? LIFT_LINES.here : LIFT_LINES.comes;
}
