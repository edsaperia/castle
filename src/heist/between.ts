// Something in the middle of every walk (docs/HEIST.md, *Short walks*): in a heist whose walks are to be short, each scene
// that has no minigame yet gets one, as near the middle of its way as the castle has a place for one, the longest way first.
import type { DressedCastle } from '../castle/dressCastle';
import type { NavGraph } from '../guards/navigation';
import type { Level } from '../player/level';
import { createRng } from '../rng';
import { metres } from '../scale';
import { isUsedBefore, roomsOf, roundsFor, withGame } from './games';
import type { HeistGame } from './games/game';
import { gamesIn } from './friend';
import { HEIST_GAMES } from './games/list';
import type { NamedRoom } from './places';
import type { Beat, Plan } from './plan';

/** A way shorter than this needs none of those that are being tried: 20 m. */
const SHORT = metres(20);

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

/** It stops every few milliseconds, for a page that has pictures to draw meanwhile. `seen` is how often each of the rough ones has been seen on this device: the least first. */
export function* placeBetween(plan: Plan, dressed: DressedCastle, level: Level, names: ReadonlyMap<string, NamedRoom>, graph: NavGraph, { seen = {}, games = HEIST_GAMES }: { seen?: Readonly<Record<string, number>>; games?: readonly HeistGame[] } = {}): Generator<void, Plan> {
  const rng = createRng(plan.seed ^ 0x2b8d);
  const beats = [...plan.beats];
  // The settled ones before those that are being tried.
  const order = games.map((game) => ({ game, times: game.isRough ? 1 + (seen[game.name] ?? 0) : 0, by: rng() })).sort((a, b) => a.times - b.times || a.by - b.by).map(({ game }) => game);
  // The settled ones have their places before any other: each in the scene where it is most in the middle.
  const longest = beats.map((beat, i) => ({ beat, i })).filter(({ beat }) => beat.round !== undefined && beat.kind !== 'out' && !beat.game).sort((a, b) => b.beat.route.length - a.beat.route.length);
  for (const own of [order.filter(({ isRough }) => !isRough), order]) for (const { beat, i } of longest) {
    if (beats[i].game || (own === order && beat.route.length < SHORT)) continue;
    const taken = new Set(beats.flatMap(({ game }) => (game ? [game.room] : [])));
    const had = new Set(beats.flatMap(gamesIn));
    place: for (const { room } of middlesOf(beat, graph)) {
      if (taken.has(room)) continue;
      for (const game of own) {
        if (had.has(game.name) || (game.who && game.who !== beat.who) || (game.isInTheWay && isUsedBefore(plan.beats, i, room, graph))) continue;
        for (const round of roundsFor(game, beat.round!)) {
          const seed = plan.seed * 31 + i;
          try {
            const found = yield* game.place({ dressed, level, graph }, { room, round, seed, beat, beats });
            if (!found) continue;
            beats[i] = withGame(beat, game, room, round, seed, found, names.get(room), game.isRough, plan.beats);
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
