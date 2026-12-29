// The last scene of Foxhall (#407, docs/STRONGROOM.md): the family's vault, whose door takes all four of the crew. The
// plan is told with one stop there, Bat's; here that becomes four scenes, one after another at the one
// door, so that nobody but Bat has to walk there: Bat brings a key, Mouse picks the lock, Dog hauls the door open, and Fox
// goes in and lifts the crown from over a sleeping cousin. A castle with no floor for one of them has the others.
import type { DressedCastle } from '../castle/dressCastle';
import { crownTable, feetAt } from '../minigames/paw/place';
import { parOf } from '../minigames/paw/paw';
import type { Round } from '../minigames/frame';
import { greatLock } from '../minigames/fit/greatDoor';
import { FIT } from '../minigames/fit/measures';
import { findHaulPlace, type LaidHaul } from '../minigames/haul/onPage';
import { HAULS } from '../minigames/sluice/place';
import { inFrom } from '../minigames/doorway';
import { TUG } from '../minigames/tug/measures';
import { pathLength, type NavGraph } from '../guards/navigation';
import type { Level } from '../player/level';
import { metres } from '../scale';
import { kindOf } from './beats';
import type { CrewName } from './ask';
import { linesAlong, type Guide } from './guide';
import { keyBy, passWords, type IsClear } from './links';
import { HEIST } from './measures';
import type { Beat, LinkKey, Plan, PlanLink, PlanRoute } from './plan';
import { routeTo } from './route';
import { vaultOf } from './vault';

/** How hard each is: the crown's is the hardest they have been, and what opens the door goes quickly, with that still to come. */
export const FOURS_ROUNDS = { lock: 2, haul: 1, crown: 3 } as const satisfies Record<string, Round>;
/** The facts that they leave for each other, and how much longer it takes without: nobody is kept out. */
const [KEYED, PICKED, HAULED, SLOWER] = ['key vault', 'vault unlocked', 'vault open', 20] as const;
/** Each begins where the last one ended, at once: from anywhere this near to it. */
const AT_ONCE = metres(8);
/** And has so many seconds to see where they are. */
const LOOKS = 4;

/** Where Bat has the key from: the first doorway on the way with a wall beside it to hang on, in the first half of it. */
function keyOnWay({ graph, storeys }: Pick<Guide, 'graph' | 'storeys'>, { path }: PlanRoute, isClear?: IsClear): Pick<LinkKey, 'at' | 'facing' | 'room'> | undefined {
  for (let i = 1; i < path.length / 2; i++) {
    const [way, inside] = [path[i], path[i - 1]];
    if (graph.kind[way] !== 'way' || graph.kind[inside] !== 'cell') continue;
    const opening = storeys.plan.openings.find(({ floor, kind, edge: [[ax, ay], [bx, by]] }) => kind === 'doorway' && floor === graph.floor[way] && Math.hypot((ax + bx) / 2 - graph.x[way], (ay + by) / 2 - graph.y[way]) < 0.01);
    const key = opening && keyBy(graph, storeys, opening, way, inside, isClear);
    if (key) return { ...key, room: graph.room[inside] };
  }
  return undefined;
}

/** Whoever is next goes on at once, where the last one left off: straight to them, with no plan between. */
export const isStraightOn = ({ kind }: Pick<Beat, 'kind'>): boolean => kind === 'lock' || kind === 'haul';

const routeOf = (graph: NavGraph, path: number[], extra = 0): PlanRoute => {
  const rooms = path.reduce<string[]>((all, id) => (graph.room[id] && all.at(-1) !== graph.room[id] ? [...all, graph.room[id]] : all), []);
  return { path, length: pathLength(graph, path) + extra, through: rooms.slice(1, -1) };
};

/** The plan with that scene as four; as it was, where its vault is another's, or whoever goes there is not Bat. */
export function withAllFour(plan: Plan, guide: Guide, dressed: DressedCastle, level: Level, isClear?: IsClear): Plan {
  const { graph, names } = guide;
  const door = vaultOf(plan);
  const i = door?.for ?? -1;
  const whole = plan.beats[i];
  const own = dressed.plan.strongroom;
  if (!door || door.opener !== 'family' || !own || !whole?.item || whole.who !== 'bat' || i !== plan.beats.length - 1) return plan;
  // Up to the last place before the door, and on from there.
  const { path, length } = whole.route;
  const into = path.findIndex((id) => graph.room[id] === door.other);
  const at = path.reduce((last, id, k) => (k < into && graph.kind[id] === 'cell' && graph.room[id] === door.room ? k : last), -1);
  if (at < 1) return plan;
  // With his way down on his wings, if it has one (glides.ts), and the time that this spares him: that is the walk's.
  const stretches = whole.route.stretches?.flatMap((one) => (one.from < at ? [{ ...one, to: Math.min(at, one.to) }] : []));
  const spares = whole.glide ? whole.glide.spares / HEIST.pace : 0;
  const [come, on] = [{ ...routeOf(graph, path.slice(0, at + 1)), ...(stretches && { stretches }) }, routeOf(graph, path.slice(at), length - pathLength(graph, path))];
  const beside = routeOf(graph, path.slice(at - 1, at + 1));
  const seed = plan.seed * 31 + i;

  const { round, hour } = whole;
  const here = names.get(door.room);
  const at3 = { x: door.at[0], y: door.at[2], z: -door.at[1] };
  const beat = (kind: string, who: CrewName, room: string, route: PlanRoute, target: number, words: string, more: Partial<Beat>): Beat => ({
    kind, who, ...(round !== undefined && { round }), where: { room, floor: own.floor }, hour, route, target, needs: [], leaves: [], slower: {}, words,
    stages: here ? linesAlong(guide, route, kindOf(kind).act(here, undefined)).map((one) => ({ room: one.room, words: one.words })) : [], named: { rooms: route.through, landmark: here?.landmark as string }, ...more,
  });
  const beats: Beat[] = [];

  const key = plan.crew.includes('mouse') ? keyOnWay(guide, come, isClear) : undefined;
  const link: PlanLink = { words: passWords('bat', 'mouse', plan.seed + i), for: 'mouse', kind: 'key', beat: i + 1, at: at3 };
  // What is on Bat's way there stays with it: the time is the walk's.
  beats.push(beat(key ? 'pass' : 'walk', 'bat', door.room, come, Math.round(come.length / HEIST.pace + spares + HEIST.allowance.walk),
    key ? 'Down to the vault with its key, for the mouse at its door.' : 'Down to the door of the vault.', key ? { hand: 2, links: [...(whole.links ?? []), link], leaves: [KEYED] } : { ...(whole.links && { links: whole.links }) }));
  if (whole.glide) beats[0] = { ...beats[0], glide: whole.glide };

  const lock = plan.crew.includes('mouse') ? greatLock({ dressed, level }, FOURS_ROUNDS.lock, seed, key !== undefined) : undefined;
  if (lock) {
    const { yaw, ...stand } = lock.locked.stand;
    beats.push(beat('lock', 'mouse', door.room, beside, FIT[FOURS_ROUNDS.lock].par + LOOKS, 'The lock of the vault, by its key and then by hand.', {
      game: { name: 'fit', round: FOURS_ROUNDS.lock, seed, room: door.room, laid: lock, isRough: true, from: { ...stand, yaw, within: AT_ONCE, isAnyWay: true } },
      ...(key && { needs: [KEYED], slower: { [KEYED]: SLOWER } }), leaves: [PICKED],
    }));
  }
  const searched = plan.crew.includes('dachshund') ? whereToHaul(dressed, level) : undefined;
  if (searched) {
    const laid: LaidHaul = { place: searched, round: FOURS_ROUNDS.haul, seed };
    beats.push(beat('haul', 'dachshund', door.room, beside, TUG[FOURS_ROUNDS.haul].par + LOOKS, 'The great door, hauled open by its wheel.', {
      game: { name: 'haul', round: FOURS_ROUNDS.haul, seed, room: door.room, laid, isRough: true, from: { ...inFrom(searched, HAULS.from), yaw: Math.atan2(-searched.out.x, -searched.out.z), within: AT_ONCE, isAnyWay: true } },
      ...(lock && { needs: [PICKED], slower: { [PICKED]: SLOWER } }), leaves: [HAULED],
    }));
  }
  const by = i + beats.length - 1;
  const goesIn = i + beats.length;

  const table = crownTable(dressed.storeys, level, FOURS_ROUNDS.crown, plan.seed);
  const { links: _links, game: _game, glide: _glide, ...rest } = whole;
  beats.push({
    ...rest, who: 'fox', route: on, target: Math.round(on.length / HEIST.pace + HEIST.allowance.walk) + (table ? parOf(FOURS_ROUNDS.crown) : 0),
    words: 'Into the vault, and the crown off its hook, from behind a cousin of mine who sleeps there.',
    stages: linesAlong(guide, on, kindOf('pick up').act(names.get(door.other)!, whole.item)).map((one) => ({ room: one.room, words: one.words })), named: { rooms: on.through, landmark: whole.named.landmark },
    ...(searched ? { needs: [HAULED], slower: { [HAULED]: SLOWER } } : { needs: [], slower: {} }), leaves: [],
    ...(table && { game: { name: 'paw' as const, round: FOURS_ROUNDS.crown, seed: plan.seed, room: door.other, laid: table, isRough: true as const, from: { ...feetAt(table, level), yaw: Math.atan2(table.out.x, table.out.z), within: metres(2.8), isAnyWay: true as const } } }),
  });

  // Each of them goes out from the door, and Fox from inside.
  const last = Math.max(...(plan.waysOut ?? []).map((way) => way.round), 0);
  const waysOut = plan.waysOut?.map((way) => {
    const end = way.round === last ? beats.find(({ who }) => who === way.who)?.route.path.at(-1) : undefined;
    const out = end === undefined ? undefined : routeTo(graph, end, [way.route.path.at(-1)!]);
    return out ? { ...way, route: routeOf(graph, out.path), target: Math.round(out.length / HEIST.pace) } : way;
  });
  return {
    ...plan, beats: [...plan.beats.slice(0, i), ...beats], ...(waysOut && { waysOut }),
    doors: plan.doors!.map((one) => (one === door ? { ...one, by, for: goesIn } : one)),
    ...(key && { keys: [...(plan.keys ?? []), { ...key, door: plan.doors!.indexOf(door), hands: [{ who: 'bat', beat: i }, { who: 'mouse', beat: i }] }] }),
  };
}

function whereToHaul(dressed: DressedCastle, level: Level) {
  const search = findHaulPlace({ dressed, level });
  for (;;) {
    const { done, value } = search.next();
    if (done) return value;
  }
}
