// The minigames on the crew's own ways (docs/WAYS.md): each stretch of a plan that is not walked is played by the game of its
// kind. Where there is none, or it finds no place in the castle as it was furnished, that way is walked after all, and told
// so: nobody is ever sent to a passage that they can't go by.
import type { DressedCastle } from '../castle/dressCastle';
import { pathLength, type NavGraph } from '../guards/navigation';
import type { Level } from '../player/level';
import { kindOf } from './beats';
import type { HeistGame } from './games/game';
import { HEIST_GAMES } from './games/list';
import { withGame } from './games';
import { linesAlong } from './guide';
import { HEIST } from './measures';
import type { Beat, Plan } from './plan';
import { marksOf, type NamedRoom } from './places';
import { routeTo } from './route';
import { wordsFor } from './words';

/** The harder rounds first, as for any minigame. It stops every few milliseconds, for a page that has pictures to draw meanwhile. */
export function* placeOwnWays(plan: Plan, dressed: DressedCastle, level: Level, names: ReadonlyMap<string, NamedRoom>, graph: NavGraph, games: readonly HeistGame[] = HEIST_GAMES): Generator<void, Plan> {
  if (!plan.beats.some(({ route }) => route.stretches)) return plan;
  const { storeys } = dressed;
  const beats = [...plan.beats];
  /** Each kind once in a heist: twice the same way of going is a chore. */
  const had = new Set<string>();
  for (const [i, beat] of beats.entries()) {
    const taken = (beat.route.stretches ?? []).filter(({ passage }) => passage);
    // One round a barred door is played already (`games/balance.ts`).
    if (!taken.length || beat.game) continue;
    const [stretch] = taken;
    // Bat's rope is none of the castle's own, and is there or not by his scene before it.
    const passage = storeys.plan.passages?.find(({ id }) => id === stretch.passage);
    if (!passage) continue;
    const game = games.find(({ goesBy }) => goesBy === stretch.kind);
    const isForth = graph.room[beat.route.path[stretch.from]] === passage.from.room;
    const [from, to] = isForth ? [passage.from.room, passage.to.room] : [passage.to.room, passage.from.room];
    let played: Beat | undefined;
    // One in a beat: with two passages on a way there is no game for the second.
    if (game && taken.length === 1 && !had.has(game.name)) {
      const seed = plan.seed * 31 + i;
      for (const round of game.harder[Math.min(beat.round ?? 1, game.harder.length) - 1]) {
        const found = yield* game.place({ dressed, level, graph }, { room: from, round, seed, beat, beats, along: { passage, from, to } });
        if (!found) continue;
        played = withGame(beat, game, from, round, seed, found, names.get(from), game.isRough, plan.beats);
        had.add(game.name);
        break;
      }
    }
    beats[i] = played ?? walked(beat);
  }
  return { ...plan, beats };

  function walked(beat: Beat): Beat {
    const { path, length } = beat.route;
    const crown = new Set(graph.room.flatMap((room, id) => (storeys.plan.rooms.find((one) => one.id === room)?.kind === 'topRoom' ? [id] : [])));
    const isToCrown = crown.has(path[path.length - 1]);
    const way = routeTo(graph, path[0], [path[path.length - 1]], isToCrown ? undefined : crown);
    if (!way) return beat;
    const place = names.get(beat.where.room)!;
    const act = kindOf(beat.kind).act(place, beat.item, beat.friend);
    // The last steps to its thing are as they were.
    const route = { ...way, length: way.length + Math.max(0, length - pathLength(graph, path)) };
    const { words, named } = wordsFor(graph, route, place, act, names);
    return {
      ...beat, route, words, named: { ...beat.named, rooms: named }, target: Math.max(1, Math.round(beat.target + (route.length - length) / HEIST.pace)),
      stages: linesAlong({ graph, storeys, names, marks: marksOf(dressed, plan.signs ?? []) }, route, act).map(({ room, words: line }) => ({ room, words: line })),
    };
  }
}
