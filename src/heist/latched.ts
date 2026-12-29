// The doors on a heist's ways that are only shut (#612): nobody has barred or locked them, and whoever is played opens them
// in passing, by the handle: gently, and it is silent; in a hurry, and it creaks; or with a shove, and it bangs. Which they
// are, and how a leaf goes, as plain data. How they are played is in `play/latched.ts`.
import { chanceOf } from '../castle/chance';
import type { Doors } from '../castle/doors';
import { hungAt, ownLeavesAt, type HungLeaf, type OwnLeaf } from '../castle/ownLeaves';
import type { ShutWay } from '../castle/shutWays';
import { DOOR } from '../doorFitting';
import type { FloorPlan } from '../floorplan/floorPlan';
import { stepLength, type NavGraph } from '../guards/navigation';
import type { Level } from '../player/level';
import { metres } from '../scale';
import { crossings, doorOf, doorwaysOf, withoutBarred } from './links';
import type { NamedRoom } from './places';
import type { Plan } from './plan';

export const LATCHED = {
  /** So many in a heist at the most; and so many at the least, wherever the ways have them. */
  most: 5, least: 2,
  /** How far along a walk one is, from where it begins and before where it ends: time to get going, and to be through. */
  begins: metres(5), ends: metres(2),
  /** How far a shove's bang is heard, which is as far as a vase's crash is, and a creak. */
  bang: metres(12), creak: metres(6),
  /** The gentlest that is a sound: so much of the whole way in a second. A gentle hand has it open in some two seconds. */
  gentle: 0.62,
  /** Going faster than that, it creaks once it has gone on for so much of its way: a slip of the thumb is nothing. */
  slips: 0.13,
  /** What it has of that is lost again in so many seconds of going gently, or standing. */
  settles: 0.8,
  /** How far open it has to be to go through it, and to look through. */
  passes: 0.55, peeps: 0.12,
  /** Shoved, it is open in so many seconds; and once one can go through it, it swings on by itself, without a sound. */
  shoved: 0.28, swings: 0.9,
  /** Two noises of one door are so far apart, in seconds. */
  again: 1.5,
} as const;

/** One of them: a shut way for as long as it is, and the castle's own leaves that shut it. `room` is the one it opens into. */
export interface LatchedDoor extends ShutWay {
  readonly at: readonly [number, number, number];
  readonly room: string;
  readonly other: string;
  readonly leaves: readonly OwnLeaf[];
  /** The beat on whose way it is first come to. */
  readonly beat: number;
}
/** One in play. */
export interface LatchedInPlay {
  readonly door: LatchedDoor;
  /** How far it is open, from 0 to 1. */
  share: number;
  /** It goes on by itself, so much of its way in a second. */
  goes: number;
  /** How much of a creak it has in it, from 0 to 1. */
  strain: number;
  /** For how long it is quiet yet, whatever is done to it: it has just made a noise. */
  hushed: number;
}

/** Somebody who would hear it: where, and in which room. */
export interface Listener { readonly x: number; readonly y: number; readonly z: number; readonly room: string | undefined; readonly is: 'guard' | 'sleeper' }

/** What is done of one in a picture, by whoever has hold of it: drawn to so far open; opened by a key that is held down, as gently as can be; or shoved. */
export type LatchedDone = { readonly to: number } | 'gently' | 'shoved' | undefined;
/** What is heard of it. */
export type LatchedNoise = 'creaks' | 'bangs' | undefined;
/** Drawn by a thumb it follows no faster than this, of its whole way in a second. */
const FASTEST = 4;

export const latchedInPlay = (door: LatchedDoor): LatchedInPlay => ({ door, share: 0, goes: 0, strain: 0, hushed: 0 });

/** A picture of one. Let go half way, it stays as it is left; once one can go through it, it swings on by itself. */
export function tickLatched(one: LatchedInPlay, done: LatchedDone, seconds: number): LatchedNoise {
  if (seconds <= 0) return undefined;
  one.hushed = Math.max(0, one.hushed - seconds);
  if (done === 'shoved') {
    [one.goes, one.strain, one.hushed] = [1 / LATCHED.shoved, 0, LATCHED.again];
    one.share = Math.min(1, one.share + one.goes * seconds);
    return 'bangs';
  }
  const was = one.share;
  if (one.goes) one.share = Math.min(1, was + one.goes * seconds);
  else if (done === 'gently') one.share = Math.min(1, was + LATCHED.gentle * 0.9 * seconds);
  // It is drawn open, and not shut again.
  else if (done) one.share = Math.min(1, Math.max(was, Math.min(done.to, was + FASTEST * seconds)));
  else if (was >= LATCHED.passes) one.goes = 1 / LATCHED.swings;
  if (one.goes || done === undefined || done === 'gently') {
    one.strain = Math.max(0, one.strain - seconds / LATCHED.settles);
    return undefined;
  }
  const over = one.share - was - LATCHED.gentle * seconds;
  one.strain = Math.max(0, over > 0 ? one.strain + over / LATCHED.slips : one.strain - seconds / LATCHED.settles);
  if (one.strain < 1) return undefined;
  one.strain = 0;
  if (one.hushed) return undefined;
  one.hushed = LATCHED.again;
  return 'creaks';
}

/** It is opened by somebody who takes care, and not by whoever is played: without a sound. */
export function opensItself(one: LatchedInPlay): void { one.goes ||= 1 / LATCHED.swings; }

/** Whether nobody goes through it yet. */
export const isShutYet = ({ share, goes }: LatchedInPlay): boolean => share < LATCHED.passes && !goes;

/** Its handle, by the free edge of its leaf, or of the left one of a pair, in the drawing's coordinates: with the door so far open. */
export function handleOf({ door }: Pick<LatchedInPlay, 'door'>, share: number): { x: number; y: number; z: number } {
  const [{ hand, way, leaves, shut, open }] = hungAt(door);
  const turn = shut.turn + (open.turn - shut.turn) * share;
  const along = (way.width / leaves - DOOR.gap * 2 - HANDLE.in) * (hand === 'left' ? 1 : -1);
  return {
    x: shut.x + (open.x - shut.x) * share + Math.cos(turn) * along, y: door.at[2] + HANDLE.high,
    z: -(shut.y + (open.y - shut.y) * share + Math.sin(turn) * along),
  };
}
/** How high it is on the leaf, and how far in from its edge. */
const HANDLE = { high: metres(1), in: metres(0.075) } as const;

/** Who hears a noise at a door that carries so far. A guard hears it half as far through a wall, as he does anything (evade.ts), and a sleeper all the way. */
export const heardAt = ({ at: [x, y, z], room, other }: Pick<LatchedDoor, 'at' | 'room' | 'other'>, carries: number, listeners: readonly Listener[]): Listener[] =>
  listeners.filter((one) => Math.abs(one.y - z) < ON_THIS_FLOOR && Math.hypot(one.x - x, one.y - z, one.z + y) < (one.is === 'sleeper' || one.room === room || one.room === other ? carries : carries / 2));

/** Nobody is thought of who is on another floor. */
const ON_THIS_FLOOR = metres(2);

/** Rooms worth a look before one goes in, though nobody is there. */
const TO_BE_SEEN: ReadonlySet<NamedRoom['kind']> = new Set(['topRoom', 'greatHall', 'destinationRoom', 'cloister', 'crypt']);

export interface LatchedAsked {
  readonly plan: Pick<Plan, 'beats' | 'doors' | 'seed'>;
  readonly graph: NavGraph;
  readonly floorPlan: Pick<FloorPlan, 'openings' | 'walledUp'>;
  readonly doors: Pick<Doors, 'models' | 'pieces'>;
  readonly level: Pick<Level, 'nearest'>;
  readonly names: ReadonlyMap<string, NamedRoom>;
}

/** Whether nothing stands where the leaves swing, but for what they swing back against. */
function swingsClear(level: Pick<Level, 'nearest'>, hung: readonly HungLeaf[], foot: number): boolean {
  return hung.every(({ shut, open, way, leaves, hand }) => {
    const long = way.width / leaves - DOOR.gap * 2;
    const side = hand === 'left' ? 1 : -1;
    return [0.15, 0.3, 0.45, 0.6, 0.75].every((k) => {
      const [x, y, turn] = [shut.x + (open.x - shut.x) * k, shut.y + (open.y - shut.y) * k, shut.turn + (open.turn - shut.turn) * k];
      return [0.6, 0.95].every((share) => level.nearest(x + Math.cos(turn) * side * long * share, -(y + Math.sin(turn) * side * long * share), foot + metres(0.1), foot + metres(1.6), metres(0.03)) === undefined);
    });
  });
}

/**
 * The doorways of beat `i`'s way that a door could be shut in: the castle's own leaves stand there, and open away from
 * whoever comes; nobody has been through it before; it is none of the links' (links.ts), nor a guard's way out of a scene;
 * and it is neither where the walk begins nor where it ends.
 */
export function latchable({ plan, graph, floorPlan, doors, level }: Omit<LatchedAsked, 'names'>, i: number): LatchedDoor[] {
  const beat = plan.beats[i];
  if (!beat) return [];
  const doorways = doorwaysOf(floorPlan);
  withoutBarred(doorways, plan as Plan);
  const { path } = beat.route;
  const before = new Set(plan.beats.slice(0, i).flatMap(({ route }) => route.path));
  const watched = new Set(plan.beats.flatMap(({ game, onStairs }) => [...(game?.watch ? [game.watch.room] : []), ...(onStairs ? [onStairs.room] : [])]));
  const far = [0];
  for (let k = 1; k < path.length; k++) far.push(far[k - 1] + stepLength(graph, path[k - 1], path[k]));
  return crossings(graph, doorways, path).flatMap((crossing) => {
    const at = far[path.indexOf(crossing.way)];
    if (before.has(crossing.way) || at < LATCHED.begins || far.at(-1)! - at < LATCHED.ends || watched.has(crossing.from)) return [];
    const { at: place, out, half, high, thick, room, other } = doorOf(graph, crossing, i, i);
    const leaves = ownLeavesAt(doors, { at: place, out, half, room, other });
    if (!leaves.length || leaves.some((leaf) => leaf.room !== room)) return [];
    const door: LatchedDoor = { at: place, out, half, high, thick, room, other, leaves, beat: i, stuff: 'wood' };
    return swingsClear(level, hungAt(door), place[2]) ? [door] : [];
  });
}

/**
 * The door to be found shut on beat `i`'s way, if any: `made` are those of the beats before. One that somebody would hear
 * comes first; else, now and then and never twice running, one with something to see beyond it, where a shove costs nothing.
 */
export function latchedFor(asked: LatchedAsked, i: number, made: readonly LatchedDoor[], listeners: readonly Listener[]): LatchedDoor | undefined {
  const { plan, names } = asked;
  if (made.length >= LATCHED.most || plan.beats[i]?.kind === 'out') return undefined;
  const all = latchable(asked, i);
  const heard = all.map((door) => ({ door, by: heardAt(door, LATCHED.bang, listeners) })).filter(({ by }) => by.length);
  // The one into the room that they are in, before one that they hear from further off.
  const nearness = ({ door, by }: (typeof heard)[number]) => Math.max(...by.map(({ room, is }) => (room === door.room ? 2 : 0) + (is === 'guard' ? 1 : 0)));
  heard.sort((a, b) => nearness(b) - nearness(a));
  if (heard.length) return heard[0].door;
  if (made.at(-1)?.beat === i - 1) return undefined;
  const wants = LATCHED.least - made.length;
  const seen = all.filter(({ room }) => { const own = names.get(room); return own !== undefined && (TO_BE_SEEN.has(own.kind) || (own.isNotable && Boolean(own.landmark)) || (wants > 0 && own.kind !== 'corridor')); });
  if (!seen.length) return undefined;
  return chanceOf(plan.seed)(`latched ${i}`) < Math.max(0.2, (3 * wants) / (plan.beats.length - i)) ? seen[0] : undefined;
}
