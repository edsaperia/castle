// The minigames in a heist's plan (docs/HEIST.md, *Minigames*). A finished plan goes in, and the same plan comes out with
// at most one shot in each round, in a room that one of its beats goes through or ends in and that has a place for it.
// Harder with each round.
import type { DressedCastle } from '../castle/dressCastle';
import type { Round } from '../minigames/frame';
import { findRange } from '../minigames/shot/place';
import { parOf } from '../minigames/shot/shot';
import { taskOf } from '../minigames/shot/words';
import type { Level } from '../player/level';
import { createRng } from '../rng';
import type { Beat, Plan } from './plan';
import { called, type NamedRoom } from './places';

/** The minigame's own rounds that each round of the heist may ask for, the wished one first. */
export const HARDER: readonly (readonly Round[])[] = [[2, 1], [3, 2, 1], [4, 3, 2, 1]];

/** `castle` is the plan's own, with its furniture. The same plan always gets the same minigames. */
export function withGames(...asked: Parameters<typeof placeGames>): Plan {
  const placing = placeGames(...asked);
  for (;;) {
    const { done, value } = placing.next();
    if (done) return value;
  }
}

/** The same, stopping every few milliseconds, for a page that has pictures to draw meanwhile. */
export function* placeGames(plan: Plan, { storeys, lamps = [] }: Pick<DressedCastle, 'storeys'> & Partial<Pick<DressedCastle, 'lamps'>>, level: Level, names: ReadonlyMap<string, NamedRoom>): Generator<void, Plan> {
  const rng = createRng(plan.seed ^ 0x51a7);
  const beats = [...plan.beats];
  const taken = new Set<string>();
  for (const round of new Set(plan.beats.map((beat) => beat.round))) {
    if (round === undefined) continue;
    // A room with lamps that a later beat of another goes through or into first: there its lamps shot out can be a link (links.ts, the lamps out).
    const lit = new Set(lamps.flatMap(({ room, kind }) => (room !== null && kind !== 'Fireplace' ? [room] : [])));
    const isCrossedAfter = (room: string, i: number) => lit.has(room) && plan.beats.some((other, j) => j > i && other.who !== plan.beats[i].who && (other.route.through.includes(room) || other.where.room === room));
    const places = plan.beats.flatMap((beat, i) => (beat.round === round ? [...beat.route.through, ...(beat.friend ? [] : [beat.where.room])].map((room) => ({ beat, i, room, order: rng(), isCrossed: isCrossedAfter(room, i) })) : []))
      .filter(({ room }) => !taken.has(room)).sort((a, b) => a.order - b.order);
    // The harder one in any of them, before an easier; but in a room crossed after, at any, before any other room.
    search: for (const [own, isCrossed] of [true, false].flatMap((crossed) => HARDER[Math.min(round, HARDER.length) - 1].map((one) => [one, crossed] as const))) {
      for (const { beat, i, room } of places.filter((place) => place.isCrossed === isCrossed)) {
        const seed = plan.seed * 31 + i;
        const range = yield* findRange(storeys, level, own, seed, room);
        if (!range) continue;
        beats[i] = withShot(beat, room, own, seed, parOf(range), taskOf(range), names.get(room));
        taken.add(room);
        break search;
      }
    }
  }
  return { ...plan, beats };
}

function withShot(beat: Beat, room: string, round: Round, seed: number, par: number, task: string, place: NamedRoom | undefined): Beat {
  const where = place ? called(place) : 'a room on the way';
  return { ...beat, game: { name: 'shot', round, seed, room }, target: beat.target + par, words: `${beat.words} In ${where}: ${task[0].toLowerCase()}${task.slice(1)}` };
}
