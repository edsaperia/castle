// The minigames in a heist's plan (docs/HEIST.md, *Minigames*). A finished plan goes in, and the same plan comes out with
// at most one of the settled ones in each round, in a room that one of its beats goes through or ends in and that has a
// place for it, harder with each round; and besides them, the rough ones that are being tried. The list is in `games/`.
import type { Level } from '../player/level';
import type { DressedCastle } from '../castle/dressCastle';
import { gamesIn } from './friend';
import { createRng } from '../rng';
import type { NavGraph } from '../guards/navigation';
import type { Round } from '../minigames/frame';
import type { GamePlace, HeistGame } from './games/game';
import { HEIST_GAMES, heistGameNamed } from './games/list';
import { isShortScene } from './fuller';
import type { Beat, Plan } from './plan';
import { called, type NamedRoom } from './places';
import { roomsOf as roomsAlong } from './stages';

/**
 * Where the friend is freed first, the first round is only that: over the wall, to the jail, the keys and her door, with no
 * minigame on its way but the jail's own (#161, X241).
 */
export const isKeptClear = ({ storeys }: Pick<DressedCastle, 'storeys'>, { round }: Pick<Beat, 'round'>): boolean => round === 1 && storeys.plan.recipe.freesFirst > 0;

/** `castle` is the plan's own, with its furniture. The same plan always gets the same minigames. */
export function withGames(...asked: Parameters<typeof placeGames>): Plan {
  const placing = placeGames(...asked);
  for (;;) {
    const { done, value } = placing.next();
    if (done) return value;
  }
}

/** The rooms that a beat goes through, and the one it ends in, but where somebody is let out of a cell. */
export const roomsOf = ({ route, friend, where }: Pick<Beat, 'route' | 'friend' | 'where'>) => [...route.through, ...(friend ? [] : [where.room])];
/** Whether a beat before this one goes through the doorway that it goes on from a room by, either way: shut, it would stop them. */
export function isUsedBefore(beats: readonly Beat[], i: number, room: string, graph?: NavGraph): boolean {
  // With the room that each sets out from, which `through` leaves out: that first doorway is gone through as well.
  const wayOf = ({ route, where }: Beat) => (graph ? roomsAlong(graph, route) : [...route.through, where.room]);
  const own = wayOf(beats[i]);
  const on = own[own.indexOf(room) + 1];
  if (on === undefined) return false;
  return beats.slice(0, i).some((beat) => { const way = wayOf(beat); return way.some((one, k) => (one === room && way[k + 1] === on) || (one === on && way[k + 1] === room)); });
}
export const roundsFor = ({ harder }: HeistGame, round: number) => harder[Math.min(round, harder.length) - 1];

/**
 * The settled ones: at most one in each round. The shot, which nearly every hall has a place for, is had once in a heist
 * and no more: with nothing else settled it was twice in 27 heists of 63, mostly for another of the crew, and strangers
 * took it for the same job again (#333, #413); `placeInstead` has another in its place. It stops every few milliseconds, for
 * a page that has pictures to draw meanwhile.
 */
export function* placeGames(plan: Plan, dressed: DressedCastle, level: Level, names: ReadonlyMap<string, NamedRoom>, games: readonly HeistGame[] = HEIST_GAMES): Generator<void, Plan> {
  const rng = createRng(plan.seed ^ 0x51a7);
  const beats = [...plan.beats];
  // Not on a beat that has its minigame already (Dog's push), nor in its room.
  const taken = new Set(plan.beats.flatMap(({ game }) => (game ? [game.room] : [])));
  // A room with lamps that a later beat of another goes through or into: there the shot puts out what is seen later (links.ts, the lamps out).
  // Not in a link's own scene, which is for its door or its key.
  const isLinks = (i: number) => ['unbar', 'break', 'key', 'pass', 'unlatch'].includes(plan.beats[i].kind);
  const lit = new Set(dressed.lamps.flatMap(({ room, kind }) => (room !== null && kind !== 'Fireplace' ? [room] : [])));
  const isLitForLater = (room: string, i: number) => !isLinks(i) && lit.has(room) && plan.beats.some((other, j) => j > i && other.who !== plan.beats[i].who && (other.route.through.includes(room) || other.where.room === room));
  for (const round of new Set(plan.beats.map((beat) => beat.round))) {
    if (round === undefined) continue;
    const places = plan.beats.flatMap((beat, i) => (beat.round === round && !beat.game && !isKeptClear(dressed, beat) ? roomsOf(beat).map((room) => ({ beat, i, room, order: rng() })) : []))
      .filter(({ room }) => !taken.has(room)).sort((a, b) => a.order - b.order);
    const used = new Set(beats.flatMap(({ game }) => (game ? [game.name] : [])));
    const settled = games.filter(({ isRough, name }) => !isRough && !(name === 'shot' && used.has(name)));
    search: for (const game of settled) {
      // The harder one in any of them, before an easier; but the shot, in a room that another crosses later, before any other room.
      const tries = game.name === 'shot' ? [true, false].flatMap((crossed) => roundsFor(game, round).map((own) => ({ own, at: places.filter(({ i, room }) => isLitForLater(room, i) === crossed) })))
        : roundsFor(game, round).map((own) => ({ own, at: places }));
      for (const { own, at } of tries) {
        for (const { beat, i, room } of at) {
          if (game.who && game.who !== beat.who) continue;
          const seed = plan.seed * 31 + i;
          const found = yield* game.place({ dressed, level }, { room, round: own, seed, beat, beats });
          if (!found) continue;
          beats[i] = withGame(beat, game, room, own, seed, found, names.get(room), false, plan.beats);
          taken.add(room);
          break search;
        }
      }
    }
  }
  return { ...plan, beats };
}

/**
 * In each later round that would have had the shot again, and has nothing settled for that, one more of those that are being
 * tried, which this heist has nowhere else: the least seen first, on a beat that has no minigame yet, once all the rest are placed.
 */
export function* placeInstead(plan: Plan, dressed: DressedCastle, level: Level, names: ReadonlyMap<string, NamedRoom>, { seen = {}, games = HEIST_GAMES, graph }: RoughAsked = {}): Generator<void, Plan> {
  const rng = createRng(plan.seed ^ 0x3c1b);
  const beats = [...plan.beats];
  const first = beats.find(({ game }) => game?.name === 'shot')?.round;
  if (first === undefined) return plan;
  const isSettled = new Set(games.filter(({ isRough }) => !isRough).map(({ name }) => name));
  const later = [...new Set(beats.flatMap(({ round }) => (round !== undefined && round > first ? [round] : [])))].filter((round) => !beats.some(({ game, round: own }) => own === round && game && isSettled.has(game.name)));
  for (const round of later) {
    const order = games.filter(({ isRough, name }) => isRough && !beats.some(({ game }) => game?.name === name)).map((game) => ({ game, times: seen[game.name] ?? 0, by: rng() })).sort((a, b) => a.times - b.times || a.by - b.by).map(({ game }) => game);
    search: for (const game of order) for (const [i, beat] of beats.entries()) {
      if (beat.round !== round || beat.kind === 'out' || beat.game || isKeptClear(dressed, beat) || (game.who && game.who !== beat.who)) continue;
      const taken = new Set(beats.flatMap((one) => (one.game ? [one.game.room] : [])));
      for (const room of new Set(roomsOf(beat))) {
        if (taken.has(room) || (game.isInTheWay && isUsedBefore(plan.beats, i, room, graph))) continue;
        for (const own of roundsFor(game, round)) {
          const seed = plan.seed * 31 + i;
          try {
            const found = yield* game.place({ dressed, level, graph }, { room, round: own, seed, beat, beats });
            if (!found) continue;
            beats[i] = withGame(beat, game, room, own, seed, found, names.get(room), true, plan.beats);
            break search;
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

/** Which of the rough ones to have: how often each has been seen on this device, for the least seen to come first; and one asked for by name, wherever there is a place for it. */
export interface RoughAsked { readonly seen?: Readonly<Record<string, number>>; readonly wants?: string; readonly games?: readonly HeistGame[]; readonly graph?: NavGraph }

/**
 * The rough ones, once the rest are placed: at most one in a round, and one more in a scene that is over in seconds; none twice, the least seen first, on beats that have
 * no minigame yet. A castle that has a place for one only where another minigame is has it there instead: every heist has
 * one that can. `bare` is the plan as it was before any were placed. One that goes wrong as it looks is left out.
 */
export function* placeRough(plan: Plan, bare: Plan, dressed: DressedCastle, level: Level, names: ReadonlyMap<string, NamedRoom>, { seen = {}, wants, games = HEIST_GAMES, graph }: RoughAsked = {}): Generator<void, Plan> {
  const rng = createRng(plan.seed ^ 0x2b8d);
  const beats = [...plan.beats];
  // A beat of the bare plan that has one is one whose way is played: a round with one of those has had its own.
  const own = bare.beats.filter(({ game }) => game?.isRough);
  const had = new Set<number>(own.flatMap(({ round }) => (round === undefined ? [] : [round])));
  // And the steady paw at the gaoler's hook is one.
  const there = new Set([...own.map(({ game }) => game!.name), ...bare.beats.flatMap(({ friend }) => gamesIn({ friend }))]);
  const order = games.filter(({ isRough, name }) => isRough && !there.has(name) && !beats.some(({ game }) => game?.name === name)).map((game) => ({ game, times: seen[game.name] ?? 0, by: rng() })).sort((a, b) => a.times - b.times || a.by - b.by).map(({ game }) => game);
  const wanted = heistGameNamed(wants, games);

  function* put(game: HeistGame, mayReplace: boolean, only?: number): Generator<void, boolean> {
    const places = bare.beats.flatMap((beat, i) => {
      if (beat.round === undefined || beat.kind === 'out' || isKeptClear(dressed, beat) || (only === undefined ? had.has(beat.round) : i !== only) || (game.who && game.who !== beat.who) || beat.game || (beats[i].game && !mayReplace) || beats[i].game?.fed) return [];
      const others = new Set(beats.flatMap((one, j) => (one.game && j !== i ? [one.game.room] : [])));
      return [...new Set(roomsOf(beat))].filter((room) => !others.has(room) && !(game.isInTheWay && isUsedBefore(bare.beats, i, room, graph))).map((room) => ({ beat, i, room, round: beat.round! }));
    });
    let kept: (() => void) | undefined;
    for (const { beat, i, room, round } of places) for (const own of roundsFor(game, round)) {
      const seed = plan.seed * 31 + i;
      try {
        const found = yield* game.place({ dressed, level, graph }, { room, round: own, seed, beat, beats });
        if (!found) continue;
        const puts = () => {
          // What the beat does for another's is kept.
          const { dinner, water, links } = beats[i];
          beats[i] = withGame({ ...beat, ...(dinner && { dinner }), ...(water && { water }), ...(links && { links }) }, game, room, own, seed, found, names.get(room), game.isRough, plan.beats);
          had.add(round);
        };
        if (!game.hasBetter || found.isWorthMore) { puts(); return true; }
        kept ??= puts;
        break;
      } catch (error) {
        console.warn(`The minigame “${game.name}” could not be placed:`, error);
        return false;
      }
    }
    kept?.();
    return kept !== undefined;
  }

  // The crown at the end is lifted as a sleeper's keys are: so there are keys first, in one of Fox's earlier scenes, whatever else that might have had (allFour.ts).
  const last = bare.beats.at(-1);
  if (last?.game?.name === 'paw') for (const [i, { who, round = 1 }] of bare.beats.entries()) if (who === 'fox' && round < (last.round ?? 1) && (yield* put(heistGameNamed('paw', games)!, true, i))) break;
  if (wanted && !there.has(wanted.name)) yield* put(wanted, true);
  for (const game of order) if (game !== wanted) yield* put(game, false);
  if (had.size === 0) for (const game of order) if (yield* put(game, true)) break;
  // And a scene that is over in seconds has one of its own, whatever its round has had (fuller.ts).
  for (const [i, beat] of bare.beats.entries()) {
    if (!isShortScene(beat) || beats[i].game || beats[i].dinner || beats[i].water) continue;
    for (const game of order) if (!beats.some((one) => one.game?.name === game.name) && (yield* put(game, false, i))) break;
  }
  return { ...plan, beats };
}

export function withGame(beat: Beat, { name }: HeistGame, room: string, round: Round, seed: number, { par, task, laid, opens }: GamePlace, place: NamedRoom | undefined, isRough: boolean | undefined, beats: readonly Beat[]): Beat {
  const where = place ? called(place) : 'a room on the way';
  // Whoever has the last beat is the first who needs the way out.
  const last = beats.length - 1;
  const link = opens && { ...opens, kind: 'door' as const, for: beats[last].who, beat: last };
  return {
    ...beat, ...(link && { links: [...(beat.links ?? []), link] }), game: { name, round, seed, room, ...(laid !== undefined && { laid }), ...(isRough && { isRough }) }, target: beat.target + par,
    words: `${beat.words} In ${where}: ${task[0].toLowerCase()}${task.slice(1)}`,
  };
}
