// Something in the middle of every walk (docs/HEIST.md, *Short walks*): in a heist whose walks are to be short, each scene
// that has no minigame yet gets one, as near the middle of its way as the castle has a place for one, the longest way first.
import type { DressedCastle } from '../castle/dressCastle';
import type { NavGraph } from '../guards/navigation';
import type { Level } from '../player/level';
import { createRng } from '../rng';
import { metres } from '../scale';
import { isKeptClear, isUsedBefore, roomsOf, roundsFor, withGame } from './games';
import type { HeistGame } from './games/game';
import { gamesIn } from './friend';
import { HEIST_GAMES } from './games/list';
import { isPrizes, type Table } from '../minigames/paw/place';
import type { NamedRoom } from './places';
import type { Beat, Plan } from './plan';

/** A way shorter than this needs none of those that are being tried: 20 m. */
const SHORT = metres(20);
/** One of this and more, 50 m, is not left without until its rooms have been looked over so many times more: a game has a place in a room by chance. */
const LONG = metres(50);
const LOOKS = 5;

/** The rooms that a beat's way comes to, each with how far along it is, and how long the longer of the two walks is that it leaves. */
export function middlesOf({ route, friend, where }: Pick<Beat, 'route' | 'friend' | 'where'>, graph: NavGraph): { room: string; at: number; leaves: number }[] {
  const { path, length } = route;
  const come = new Map<string, number>();
  let along = 0;
  path.forEach((id, i) => {
    if (i > 0) along += Math.hypot(graph.x[id] - graph.x[path[i - 1]], graph.y[id] - graph.y[path[i - 1]]);
    if (graph.room[id] && !come.has(graph.room[id])) come.set(graph.room[id], along);
  });
  return roomsOf({ route, friend, where }).flatMap((room) => { const at = come.get(room); return at === undefined ? [] : [{ room, at, leaves: Math.max(at, length - at) }]; })
    .sort((a, b) => a.leaves - b.leaves);
}

/**
 * Whoever has just been let out does first what only they can: one of their own minigames, on their first scene that has a
 * place for one, before a guard to creep past or anything else is put there. A stranger freed Bat and only ever walked as
 * him (#161). The first round of a game that fits, however late in the heist: nobody has played as them before.
 */
export function* placeFirstOfFreed(plan: Plan, dressed: DressedCastle, level: Level, names: ReadonlyMap<string, NamedRoom>, graph: NavGraph, { seen = {}, games = HEIST_GAMES }: { seen?: Readonly<Record<string, number>>; games?: readonly HeistGame[] } = {}): Generator<void, Plan> {
  const beats = [...plan.beats];
  if (dressed.storeys.plan.recipe.watches === 0) return plan;
  for (const [freed, { friend }] of plan.beats.entries()) {
    const theirs = plan.beats.flatMap((beat, i) => (friend && i > freed && beat.who === friend.who && beat.kind !== 'out' ? [i] : []));
    if (theirs.some((i) => HEIST_GAMES.some(({ name, who }) => who === friend!.who && name === beats[i].game?.name))) continue;
    // The least seen first, and else as they are listed: Bat's echo, which is flown from memory, is the last of his.
    const own = games.filter(({ who }) => who === friend?.who).sort((a, b) => (seen[a.name] ?? 0) - (seen[b.name] ?? 0));
    place: for (const i of theirs) {
      if (beats[i].game) continue;
      const taken = new Set(beats.flatMap(({ game }) => (game ? [game.room] : [])));
      for (const game of own) for (const { room } of middlesOf(beats[i], graph)) {
        if (taken.has(room) || beats.some((one) => one.game?.name === game.name) || (game.isInTheWay && isUsedBefore(plan.beats, i, room, graph))) continue;
        const seed = plan.seed * 31 + i;
        try {
          const found = yield* game.place({ dressed, level, graph }, { room, round: 1, seed, beat: beats[i], beats });
          if (!found) continue;
          beats[i] = withGame(beats[i], game, room, 1, seed, found, names.get(room), game.isRough, plan.beats);
          break place;
        } catch (error) {
          console.warn(`The minigame “${game.name}” could not be placed:`, error);
          break;
        }
      }
    }
  }
  return { ...plan, beats };
}

/** It stops every few milliseconds, for a page that has pictures to draw meanwhile, and gives the plan as it stands each time a beat has its minigame (#267). `seen` is how often each of the rough ones has been seen on this device: the least first. */
export function* placeBetween(plan: Plan, dressed: DressedCastle, level: Level, names: ReadonlyMap<string, NamedRoom>, graph: NavGraph, { seen = {}, games = HEIST_GAMES }: { seen?: Readonly<Record<string, number>>; games?: readonly HeistGame[] } = {}): Generator<Plan | void, Plan> {
  const rng = createRng(plan.seed ^ 0x2b8d);
  const beats = [...plan.beats];
  // The settled ones before those that are being tried.
  const order = games.map((game) => ({ game, times: game.isRough ? 1 + (seen[game.name] ?? 0) : 0, by: rng() })).sort((a, b) => a.times - b.times || a.by - b.by).map(({ game }) => game);
  // The settled ones have their places before any other: each in the scene where it is most in the middle. The longest
  // first, for every long walk to have one, though on a slow phone a short one played first then has its own later (#267).
  const longest = beats.map((beat, i) => ({ beat, i })).filter(({ beat }) => beat.round !== undefined && beat.kind !== 'out' && !beat.game && !isKeptClear(dressed, beat)).sort((a, b) => b.beat.route.length - a.beat.route.length);
  // And at last a long way that is still without one is looked over again, from other places in its rooms.
  const passes = [{ own: order.filter(({ isRough }) => !isRough), least: 0, looks: 0 }, { own: order, least: SHORT, looks: 0 }, ...Array.from({ length: LOOKS }, (_, k) => ({ own: order, least: LONG, looks: k + 1 }))];
  for (const { own, least, looks } of passes) for (const { beat, i } of longest) {
    if (beats[i].game || beat.route.length < least) continue;
    const taken = new Set(beats.flatMap(({ game }) => (game ? [game.room] : [])));
    // The keys first, where the great prize is lifted at the end as they are.
    const had = new Set(beats.flatMap((one) => (isPrizes(one.game?.laid as Table | undefined) ? [] : gamesIn(one))));
    place: for (const { room } of middlesOf(beat, graph)) {
      if (taken.has(room)) continue;
      for (const game of own) {
        if (had.has(game.name) || (game.who && game.who !== beat.who) || (game.isInTheWay && isUsedBefore(plan.beats, i, room, graph))) continue;
        for (const round of roundsFor(game, beat.round!)) {
          const seed = plan.seed * 31 + i + looks * 1000;
          try {
            const found = yield* game.place({ dressed, level, graph }, { room, round, seed, beat, beats });
            if (!found) continue;
            beats[i] = withGame(beat, game, room, round, seed, found, names.get(room), game.isRough, plan.beats);
            yield { ...plan, beats: [...beats] };
            break place;
          } catch (error) {
            console.warn(`The minigame “${game.name}” could not be placed:`, error);
            break;
          }
        }
      }
    }
  }
  return { ...plan, beats };
}
