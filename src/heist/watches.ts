// The scenes past the guards in a heist's plan (docs/HEIST.md, *Minigames*): at most one in each round, in a room that one
// of its beats goes through, and never in the first beat. Whoever's beat it is gets past them on their own way, which the
// guards' rounds cross. Only where a way past has been found, and never where there is another minigame.
import { placeMillStop } from './millStop';
import { placeOwnWays } from './ownWays';
import { placeAtWall } from './walledUp';
import type { DressedCastle } from '../castle/dressCastle';
import type { Point } from '../grid/grid';
import { howLitIn } from '../guards/howLit';
import type { NavGraph } from '../guards/navigation';
import type { Player } from '../player/movement';
import { JOINS, parOf } from '../minigames/evade/evade';
import { findWatch, type Through } from '../minigames/evade/place';
import type { Level } from '../player/level';
import { createRng } from '../rng';
import { metres } from '../scale';
import type { Round } from '../minigames/frame';
import { withBellLifted } from './bellHook';
import { placeBetween, placeFirstOfFreed } from './between';
import { withLedges, withRopeWalk, withWindowRope } from './games/balance';
import { placeGames, placeInstead, placeRough, type RoughAsked } from './games';
import { HEIST_GAMES } from './games/list';
import { withClockwork } from './clockwork';
import { withDogsWork } from './dogsPlace';
import { placeDinner } from './dinner';
import { withDraught } from './draught';
import { placeFountain } from './fountain';
import { kindOf } from './beats';
import { linesAlong, turningsOf } from './guide';
import { called, marksOf, type NamedRoom } from './places';
import { placeStairGuards } from './stairGuard';
import { signsAt, type Sign } from './signs';
import type { Beat, Plan } from './plan';

/** The scene's own rounds that each round of the heist may ask for, the wished one first: the first they meet is an easy one. */
const HARDER: readonly (readonly Round[])[] = [[1, 2], [2, 1], [3, 2, 1]];
/** So many rooms of a round are looked in, at most: a phone does it while the heist goes on. */
const MOST = 14;
/** It begins as the player comes this near to its start, or into its room no further from it than whoever walks in may be. */
const NEAR = metres(2);
/** Turned to it by no more than 50 degrees to either side: whoever has just come in by a window is not sent out by it again before they have looked round. */
const TURNED = Math.cos((50 * Math.PI) / 180);

/** The scene's way out and the way's own turning are the same doorway within this. */
const BESIDE = metres(2);

/** The ways a beat goes through rooms, from doorway to doorway. */
export function throughs({ route }: Pick<Beat, 'route'>, graph: NavGraph): Through[] {
  const { path } = route;
  const at = (node: number): Point => [graph.x[node], graph.y[node]];
  return [...new Set(route.through)].flatMap((room) => {
    const own = path.flatMap((node, i) => (graph.room[node] === room ? [i] : []));
    const [before, after] = [path[(own[0] ?? 0) - 1], path[(own.at(-1) ?? path.length) + 1]];
    // Gone through twice, it is another scene each time, and which is meant could not be told.
    const isOnce = own.every((i, k) => k === 0 || path.slice(own[k - 1], i).every((node) => !graph.room[node] || graph.room[node] === room));
    return before === undefined || after === undefined || !isOnce ? [] : [{ room, from: at(before), to: at(after) }];
  });
}

/** Every minigame of a plan: the shots, the scenes past the guards, and then the rough ones that are being tried. It stops every few milliseconds, for a page that has pictures to draw meanwhile. */
export function* placeScenes(plan: Plan, dressed: DressedCastle, level: Level, names: ReadonlyMap<string, NamedRoom>, graph: NavGraph, rough?: RoughAsked): Generator<Plan | void, Plan> {
  // The plan as it stands is given after each of the steps, for a beat about to be played to have its minigame from then on (#267).
  // A way of their own is played wherever the castle has it, and its clock is mended first; the rest are placed round those.
  // And where a vault is behind the mill's water, Dog is at the mill before anything else is asked of her there.
  plan = withBellLifted(plan, dressed, level);
  const bare = yield* placeMillStop(withClockwork(yield* placeAtWall(yield* placeOwnWays(withRopeWalk(withWindowRope(withLedges(plan, dressed, level, graph), dressed, level, graph), dressed, graph), dressed, level, names, graph), dressed, level, names, graph), dressed, level, names), dressed, level, names);
  yield bare;
  // The castle's own story first: the guard who waits for his dinner, or the one who looks after the fountain.
  const hungry = yield* placeDinner(withDogsWork(bare, dressed.storeys, graph, names), dressed, level, names, graph, throughs);
  const waiting = yield* placeFountain(hungry, dressed, level, names, graph);
  yield waiting;
  // With its walks to be short, each of them has something in its middle, wherever else there might be a place: after what
  // the castle is for, and its scenes past the guards.
  const isShort = dressed.storeys.plan.recipe.shortWalks > 0;
  const gamed = yield* placeGames(waiting, dressed, level, names, isShort ? HEIST_GAMES.filter(({ isItsOwn }) => isItsOwn) : HEIST_GAMES);
  yield gamed;
  const freed = isShort ? yield* placeFirstOfFreed(gamed, dressed, level, names, graph, rough) : gamed;
  yield freed;
  const seen = yield* placeWatches(freed, dressed, level, names, graph);
  yield seen;
  const watched = isShort ? yield* placeBetween(seen, dressed, level, names, graph, rough) : seen;
  yield watched;
  const settled = yield* placeShields(watched, dressed, level, names, graph);
  yield settled;
  // The pipes are one of the rough ones, and stay where the story has them.
  const own: Plan = { ...bare, beats: bare.beats.map((beat, i) => (settled.beats[i].game?.name === 'pipes' ? { ...beat, game: settled.beats[i].game } : beat)) };
  const tried = isShort && !rough?.wants ? settled : yield* placeRough(settled, own, dressed, level, names, { ...rough, graph });
  yield tried;
  const played = isShort ? tried : yield* placeInstead(tried, dressed, level, names, { ...rough, graph });
  // Once every guard has his place: which of them has what Mouse brews in his cup.
  const poured = withDraught(played, level);
  yield poured;
  // The guard on a stairwell's landing is besides all those.
  return yield* placeStairGuards(poured, dressed, level, graph);
}

/** The same all at once, for a page that has nothing else to do. */
export function withScenes(...asked: Parameters<typeof placeScenes>): Plan {
  const placing = placeScenes(...asked);
  for (;;) {
    const { done, value } = placing.next();
    if (done) return value;
  }
}

/**
 * A shield by the way out of each scene past the guards, and one of another colour by a wrong way out, by the rule that all
 * signs have (signs.ts): at a run nobody has the time to tell one doorway from another. And by every other way that is not
 * told plainly: the links have since sent some of the crew by ways that had none, such as Dog's 17 rooms to a window for Bat
 * (Goosemere 12, #462), where a stranger never arrived. The ways are then told by them too.
 */
export function* placeShields(plan: Plan, dressed: DressedCastle, level: Level, names: ReadonlyMap<string, NamedRoom>, graph: NavGraph): Generator<void, Plan> {
  const { signs: had = [] } = plan;
  const guide = { graph, storeys: dressed.storeys, names, marks: marksOf(dressed, had) };
  const forks = plan.beats.flatMap(({ route, game }) => {
    const { exit, room } = game?.watch ?? {};
    return turningsOf(guide, route).filter((one) => !one.isPlain || (exit && one.room === room && Math.hypot(one.way.x - exit.x, one.way.y + exit.z) < BESIDE));
  });
  let signs: readonly Sign[] = had;
  for (const room of new Set(forks.map((one) => one.room))) {
    yield;
    signs = signsAt(dressed, guide, level, forks.filter((one) => one.room === room), plan.seed, signs);
  }
  if (signs.length === had.length) return plan;
  const signed = { ...guide, marks: marksOf(dressed, signs) };
  const beats = [...plan.beats];
  for (const [i, beat] of beats.entries()) {
    if (!beat.stages) continue;
    yield;
    beats[i] = { ...beat, stages: linesAlong(signed, beat.route, kindOf(beat.kind).act(names.get(beat.where.room)!, beat.item, beat.friend)).map(({ room, words }) => ({ room, words })) };
  }
  return { ...plan, beats, signs: [...signs] };
}

export function* placeWatches(plan: Plan, dressed: DressedCastle, level: Level, names: ReadonlyMap<string, NamedRoom>, graph: NavGraph): Generator<void, Plan> {
  const { storeys } = dressed;
  // As light as it is while everything burns: what is put out by then only makes it easier.
  const howLit = howLitIn({ dressed });
  const rng = createRng(plan.seed ^ 0x3e19);
  const beats = [...plan.beats];
  const taken = new Set(beats.flatMap(({ game }) => (game ? [game.room] : [])));
  const rounds = [...new Set(beats.map((beat) => beat.round))].flatMap((round) => (round === undefined ? [] : [{ round, ways: beats.flatMap((beat, i) =>
    (i > 0 && beat.round === round && !beat.game && !beat.comesIn ? throughs(beat, graph).map((through) => ({ beat, i, through, order: rng() })) : [])).sort((a, b) => a.order - b.order) }]));
  let left = storeys.plan.recipe.watches;
  // The later rounds first: where there are to be fewer than rounds, the first is the gentle one.
  for (const { round, ways: all } of rounds.reverse()) {
    if (left <= 0) break;
    const ways = all.filter(({ through }) => !taken.has(through.room)).slice(0, MOST);
    search: for (const own of HARDER[Math.min(round, HARDER.length) - 1]) {
      for (const { beat, i, through } of ways) {
        const seed = plan.seed * 37 + i;
        const watch = yield* findWatch(storeys, level, own, seed, through, howLit);
        if (!watch) continue;
        const { room } = through;
        const place = names.get(room);
        beats[i] = {
          ...beat, game: { name: 'evade', round: own, seed, room, watch }, target: beat.target + Math.max(0, parOf(watch) - watch.walk),
          words: `${beat.words} In ${place ? called(place) : 'a room on the way'}: past ${watch.guards.length > 1 ? 'two guards' : 'a guard'}, unseen.`,
        };
        taken.add(room);
        left--;
        break search;
      }
    }
  }
  return { ...plan, beats };
}

/**
 * Whether a beat's minigame begins, with the player there: as they come into its room. A scene past the guards begins a
 * little before its room, where the guards can be seen from, or as they come in close by; for one who comes in by some other
 * way there is none, for its beginning would have to snatch them across the room.
 */
export function beginsAt({ room, watch, from }: NonNullable<Beat['game']>, here: string | undefined, { x, y, z, yaw = 0 }: Pick<Player, 'x' | 'y' | 'z'> & Partial<Pick<Player, 'yaw'>>): boolean {
  if (from) return here === room && Math.abs(y - from.y) < metres(0.5) && Math.hypot(x - from.x, z - from.z) < from.within && (from.isAnyWay === true || Math.cos(yaw - from.yaw) > TURNED);
  if (!watch) return here === room;
  const far = Math.hypot(x - watch.start.x, z - watch.start.z);
  return Math.abs(y - watch.start.y) < metres(0.5) && (far < NEAR || here === room && far < JOINS);
}
