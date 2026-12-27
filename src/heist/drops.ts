// What Bat drops in a heist (docs/HEIST.md, *Minigames*): Bat's own way seldom goes through a hall high enough to fly in,
// but Bat needs no way to one. So it is a scene of its own, in a hall or a court that another of the crew has to cross later:
// Bat brings them something there, and knocks out whoever guards it. This finds the place; the plan's links put it in.
import type { DressedCastle } from '../castle/dressCastle';
import { dropsIn, type Drop, type Wants } from '../minigames/drop/lay';
import { tallRooms } from '../minigames/drop/space';
import type { ThingName } from '../minigames/drop/things';
import type { Round } from '../minigames/frame';
import type { Level } from '../player/level';
import type { Plan } from './plan';

type Castle = { readonly dressed: Pick<DressedCastle, 'storeys' | 'lamps' | 'cloths'>; readonly level: Level };

/** A drop in a room, or undefined where that is too low or too narrow, or nobody could stand where things fall. It stops every few milliseconds, for a page that has pictures to draw. */
export function* findDrop(castle: Castle, room: string, round: Round, seed: number, wants: Wants): Generator<void, Drop | undefined> {
  for (const drop of dropsIn(castle, round, seed, room, wants)) {
    if (drop) return drop;
    yield;
  }
  return undefined;
}

/** A beat of another's that goes through a room where Bat can bring them something first. */
export interface Bringing { /** The beat that it is for, by its place in `plan.beats`. */ readonly for: number; readonly drop: Drop }

/**
 * The first beat of somebody else's, after the plan's first, that goes through or ends in a room where Bat can drop `brings`
 * to them, and in which nothing else is played. It stops every few milliseconds, and the same plan always gets the same.
 */
export function* findBringing(plan: Plan, castle: Castle, round: Round, brings: ThingName): Generator<void, Bringing | undefined> {
  const tall = new Set(tallRooms(castle.dressed).map(({ id }) => id));
  const taken = new Set(plan.beats.flatMap(({ game }) => (game ? [game.room] : [])));
  const tried = new Map<string, Drop | undefined>();
  for (const [i, { who, kind, route, where }] of plan.beats.entries()) {
    if (i === 0 || who === 'bat' || kind === 'out') continue;
    for (const room of [...route.through, where.room]) {
      if (!tall.has(room) || taken.has(room)) continue;
      if (!tried.has(room)) tried.set(room, yield* findDrop(castle, room, round, plan.seed * 43 + i, { brings }));
      const drop = tried.get(room);
      if (drop) return { for: i, drop };
    }
  }
  return undefined;
}
