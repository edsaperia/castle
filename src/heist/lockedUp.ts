// The plan's second way with whoever a guard has caught (Ed, 2026-12-27: "another character can knock the guard out or
// spring them from the dungeon"): nobody has knocked him out, so he takes them down to a cell, and one of the others
// springs them from it, as a friend is sprung (friend.ts). That is a beat more in the plan, before the one that was broken
// off, which then goes on from the jail. It is worked out while the scene past the guards is played. Plain data: play.ts plays it.
import type { DressedCastle } from '../castle/dressCastle';
import { pathLength, reachable, type NavGraph } from '../guards/navigation';
import type { Round } from '../minigames/frame';
import type { Level } from '../player/level';
import { metres } from '../scale';
import type { CrewName } from './ask';
import { beatIn } from './beatMaker';
import { COUNTDOWN } from './countdown';
import { RESCUE } from './capture';
import { heldIn } from './jail';
import { HEIST } from './measures';
import type { Mark, NamedRoom } from './places';
import type { Beat, Plan, PlanRoute } from './plan';
import { gatePlace, placesIn, routeTo } from './route';

export const LOCKED = {
  /** Whoever comes begins about so far from the cell: if they were further off, the rest of it they have gone meanwhile; and if they were by it already, they come down behind the guard. */
  from: metres(18),
} as const;

/** Who springs whom, from where. */
export interface LockedUp {
  readonly caught: CrewName;
  readonly springer: CrewName;
  /** The guard's way with them, from where they were caught to before the cell. */
  readonly route: PlanRoute;
  readonly cell: number;
  /** The beat of it, which begins where whoever comes is by then. */
  readonly beat: Beat;
}

export interface LockedAsk {
  readonly graph: NavGraph;
  readonly dressed: DressedCastle;
  readonly level: Level;
  readonly names: ReadonlyMap<string, NamedRoom>;
  readonly marks?: ReadonlyMap<string, readonly Mark[]>;
  readonly caught: CrewName;
  /** Places of the graph: where whoever may be caught is, and each who could come. */
  readonly from: number;
  readonly others: ReadonlyMap<CrewName, number>;
  readonly round: Round;
  readonly seed: number;
  /** Cells that somebody is in already. */
  readonly full: ReadonlySet<number>;
  /** Places of the graph in doors that are still barred (links.ts): gone round, if there is a way round. */
  readonly barred?: ReadonlySet<number>;
  /** The beat that is broken off. */
  readonly broken: Beat;
  /** How the plan's times are paced. */
  readonly times: number;
}

/** Where along a way to the jail whoever comes begins: standing on a floor, in a room, far enough from its end. Undefined where it is too short for that. */
function beginsAt(graph: NavGraph, path: readonly number[], jail: string): number | undefined {
  for (let i = path.length - 1; i > 0; i--) {
    const id = path[i];
    if (graph.kind[id] === 'cell' && graph.room[id] && graph.room[id] !== jail && !Number.isNaN(graph.height[id]) && pathLength(graph, path.slice(i)) >= LOCKED.from) return id;
  }
  return undefined;
}

/** Who springs them, if anybody can get to the jail and it has a cell to spare: the nearest to it. It stops every few milliseconds. */
export function* seekLockedUp({ graph, dressed, level, names, marks, caught, from, others, round, seed, full, barred, broken, times }: LockedAsk): Generator<void, LockedUp | undefined> {
  const places = dressed.dungeon?.places;
  const jail = places && names.get(places.room);
  if (!places || !jail) return undefined;
  const inside = reachable(graph, gatePlace(graph, dressed.storeys.plan.gate));
  const inRoom = placesIn(graph, places.room, inside);
  yield;
  const near = [...others].flatMap(([who, at]) => {
    const way = who === caught ? undefined : routeTo(graph, at, inRoom, barred);
    return way ? [{ who, at, way }] : [];
  }).sort((a, b) => a.way.length - b.way.length)[0];
  if (!near) return undefined;
  yield;
  const { who: springer, way } = near;
  const held = heldIn({ graph, dressed, level, inRoom, come: way.path.at(-1)!, who: caught, by: springer, game: { round, seed }, full });
  if (!held) return undefined;
  yield;
  const [led, whole] = [from, near.at].map((one) => routeTo(graph, one, [held.node], barred));
  if (!led || !whole) return undefined;
  const at = beginsAt(graph, whole.path, places.room) ?? beginsAt(graph, led.path, places.room) ?? near.at;
  const making = { graph, level, names, storeys: dressed.storeys, marks, inside };
  const made = beatIn(making, { at, stepBack: 0, hour: broken.hour }, jail, 'spring', springer, (ends) => routeTo(graph, at, ends, barred), broken.round, held);
  return made && { caught, springer, route: led, cell: held.cell, beat: { ...made.beat, target: made.beat.target * times, isBackup: true } };
}

/** The plan with the backup in it: before beat `i`, which goes on from the jail by the way `on`, and whose minigame is behind them. Whatever tells of later beats by their number still means the same ones. */
export function withBackup(plan: Plan, i: number, backup: Beat, on: PlanRoute): Plan {
  const moved = (beat: number) => (beat >= i ? beat + 1 : beat);
  const beats = plan.beats.map((beat) => (beat.links ? { ...beat, links: beat.links.map((link) => ({ ...link, beat: moved(link.beat) })) } : beat));
  const { game: _, ...broken } = beats[i];
  return {
    ...plan,
    beats: [...beats.slice(0, i), backup, { ...broken, route: on }, ...beats.slice(i + 1)],
    ...(plan.doors && { doors: plan.doors.map((door) => ({ ...door, by: moved(door.by), for: moved(door.for) })) }),
    ...(plan.keys && { keys: plan.keys.map((key) => ({ ...key, hands: key.hands.map((one) => ({ ...one, beat: moved(one.beat) })) })) }),
    ...(plan.darks && { darks: plan.darks.map((one) => ({ ...one, by: moved(one.by), for: moved(one.for) })) }),
    ...(plan.places && { places: plan.places.map((place) => ({ ...place, by: place.by.map((one) => ({ ...one, beat: moved(one.beat) })), ...(place.overlooked && { overlooked: { ...place.overlooked, beat: moved(place.overlooked.beat) } }) })) }),
  };
}

/** What the countdown is given for the springing: half of what a scene of its own would have, so that it costs time. */
export const springSeconds = ({ target }: Pick<Beat, 'target'>): number => Math.round(target * COUNTDOWN.give * RESCUE.gives);
/** But with less left than a quick player needs for it, it is made up to that: being caught costs time, and not the heist. */
export const leastFor = ({ target }: Pick<Beat, 'target'>): number => Math.round(target);
/** What more it is given once they are out, for how much further the broken beat's way is from there. */
export const onwardSeconds = (further: number): number => Math.max(0, Math.round((further / HEIST.pace) * RESCUE.gives));
