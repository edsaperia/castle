// Small things that can be picked up, carried, put down, dropped and thrown: goblets, books, candlesticks, chess pieces,
// a heist's loot, and the crown, which is worn. Plain numbers only.
import type { Cast } from './bolts';
import { sphereHit } from './hits';
import { metres } from '../scale';
import { BOUNCE, FLIGHT_STEP, GRAVITY, HAND_REACH, LOWEST, THROW_LIFT, THROW_SPEED } from './measures';
import { add, dot, length, scale, unit, vec, type Vec } from './vec';

/** What each castle's heist is about, one to a castle, in the campaign's order (src/heist/loot.ts). There is one crown, and it is the last. */
export const GREAT_PRIZES = ['Golden Cheese', 'Bell That Never Rang', 'Moor Cup', 'Golden Egg', 'Honey Pot', 'Orrery', 'Crown'] as const;
export type GreatPrize = (typeof GREAT_PRIZES)[number];

export type ThingKind = 'Goblet' | 'Book' | 'Candlestick' | 'Chess king' | 'Chess pawn' | GreatPrize
  // The rest of a heist's loot: Mousehold's, Belfry Crag's, Houndsmoor's, Goosemere's, Bearbridge's, Owlscar's and Foxhall's.
  | 'Bracelet' | 'Silver thimble' | 'Golden teapot'
  | 'Moonstone earrings' | 'Silver hand bell' | 'Reliquary'
  | 'Hunting horn' | 'Salt cellar' | 'Ruby collar'
  | 'Silver ewer' | 'Scent bottle' | 'Jewelled book' | 'Silver frog' | 'Pearl fan'
  | 'Golden king' | 'Silver trout' | 'Amber necklace' | 'Golden beehive' | 'Golden scales'
  | 'Emerald spectacles' | 'Jet owl' | 'Star globe' | 'Diamond hourglass' | 'Astrolabe'
  | 'Gold candlestick' | 'Ruby goblet' | 'Golden hen' | 'Jewel casket' | 'Fox cub portrait';

export const isGreatPrize = (kind: string): kind is GreatPrize => (GREAT_PRIZES as readonly string[]).includes(kind);

/** How big each is: its height, and how far it reaches out from its middle. */
export const THING_SIZES: Readonly<Record<ThingKind, { readonly height: number; readonly radius: number }>> = {
  Goblet: { height: metres(0.17), radius: metres(0.045) },
  Book: { height: metres(0.06), radius: metres(0.15) },
  Candlestick: { height: metres(0.3), radius: metres(0.06) },
  'Chess king': { height: metres(0.1), radius: metres(0.022) },
  'Chess pawn': { height: metres(0.055), radius: metres(0.018) },
  'Silver ewer': { height: metres(0.266), radius: metres(0.13) },
  'Salt cellar': { height: metres(0.2), radius: metres(0.07) },
  Reliquary: { height: metres(0.24), radius: metres(0.1) },
  'Jewelled book': { height: metres(0.07), radius: metres(0.14) },
  'Golden king': { height: metres(0.17), radius: metres(0.04) },
  Astrolabe: { height: metres(0.24), radius: metres(0.09) },
  'Scent bottle': { height: metres(0.14), radius: metres(0.045) },
  'Jewel casket': { height: metres(0.13), radius: metres(0.12) },
  // As the castle draws it on its stand (src/castle/crown.ts).
  Crown: { height: 0.22, radius: 0.11 },
  // The loot that src/props/lootThings.ts makes.
  'Silver thimble': { height: metres(0.105), radius: metres(0.043) },
  Bracelet: { height: metres(0.128), radius: metres(0.056) },
  'Golden teapot': { height: metres(0.114), radius: metres(0.089) },
  'Golden Cheese': { height: metres(0.209), radius: metres(0.132) },
  'Moonstone earrings': { height: metres(0.134), radius: metres(0.051) },
  'Silver hand bell': { height: metres(0.155), radius: metres(0.049) },
  'Bell That Never Rang': { height: metres(0.415), radius: metres(0.150) },
  'Hunting horn': { height: metres(0.154), radius: metres(0.134) },
  'Ruby collar': { height: metres(0.136), radius: metres(0.079) },
  'Moor Cup': { height: metres(0.415), radius: metres(0.166) },
  'Silver frog': { height: metres(0.094), radius: metres(0.056) },
  'Pearl fan': { height: metres(0.190), radius: metres(0.141) },
  'Golden Egg': { height: metres(0.319), radius: metres(0.145) },
  'Silver trout': { height: metres(0.159), radius: metres(0.090) },
  'Amber necklace': { height: metres(0.148), radius: metres(0.078) },
  'Golden beehive': { height: metres(0.142), radius: metres(0.062) },
  'Golden scales': { height: metres(0.241), radius: metres(0.131) },
  'Honey Pot': { height: metres(0.744), radius: metres(0.295) },
  'Emerald spectacles': { height: metres(0.088), radius: metres(0.063) },
  'Jet owl': { height: metres(0.154), radius: metres(0.045) },
  'Star globe': { height: metres(0.222), radius: metres(0.078) },
  'Diamond hourglass': { height: metres(0.203), radius: metres(0.046) },
  Orrery: { height: metres(0.375), radius: metres(0.570) },
  'Gold candlestick': { height: metres(0.300), radius: metres(0.066) },
  'Ruby goblet': { height: metres(0.171), radius: metres(0.046) },
  'Golden hen': { height: metres(0.168), radius: metres(0.089) },
  'Fox cub portrait': { height: metres(0.215), radius: metres(0.079) },
};

export interface Thing {
  readonly id: number;
  readonly kind: ThingKind;
  /** The middle of its foot. */
  at: Vec;
  velocity: Vec;
  /** Which way it is turned, about the upright. */
  yaw: number;
  state: 'resting' | 'moving' | 'held' | 'worn';
  /** Where it goes back to when the player starts again, if anywhere: the great prize's stand. */
  readonly home?: Vec;
}

/** The things in the world, the one in the hands, and the one on the head. */
export interface Things { readonly all: Thing[]; held: Thing | undefined; worn: Thing | undefined; next: number }

export const createThings = (): Things => ({ all: [], held: undefined, worn: undefined, next: 1 });

/** Whether it lies where it is at home, as a great prize on its stand. */
export const isAtHome = ({ state, at, home }: Thing): boolean => state === 'resting' && home !== undefined && at.x === home.x && at.y === home.y && at.z === home.z;

/** Only the crown is worn. */
export const isWorn = (kind: ThingKind): boolean => kind === 'Crown';

export function placeThing(things: Things, kind: ThingKind, at: Vec, yaw = 0): Thing {
  const thing: Thing = { id: things.next++, kind, at, velocity: vec(0, 0, 0), yaw, state: 'resting', ...(isGreatPrize(kind) ? { home: at } : {}) };
  things.all.push(thing);
  return thing;
}

/** The middle of a thing, and how near a line must pass to touch it: a little more than it is, for a hand is not a point. */
const middleOf = ({ kind, at }: Thing) => add(at, vec(0, THING_SIZES[kind].height / 2, 0));
const grasp = ({ kind }: Thing) => Math.max(THING_SIZES[kind].radius, THING_SIZES[kind].height / 2) + metres(0.08);

/** The nearest thing not held or worn whose reach a line from the eye passes through, within the hands' reach and before `far`. */
export function thingAimedAt(things: Things, eye: Vec, way: Vec, far = HAND_REACH): Thing | undefined {
  let best: { thing: Thing; distance: number } | undefined;
  for (const thing of things.all) {
    if (thing.state === 'held' || thing.state === 'worn') continue;
    const middle = middleOf(thing);
    const distance = sphereHit(eye.x - middle.x, eye.y - middle.y, eye.z - middle.z, way, grasp(thing));
    // A thing can be in what the player meets of something else, as a great prize is in its stand's block: it is reached
    // that little way beyond.
    if (distance !== undefined && distance <= Math.min(far + grasp(thing), HAND_REACH) && (!best || distance < best.distance)) best = { thing, distance };
  }
  return best?.thing;
}

export function pickUp(things: Things, thing: Thing): void {
  thing.state = 'held';
  thing.velocity = vec(0, 0, 0);
  things.held = thing;
}

/** Puts a thing on the head. */
export function wear(things: Things, thing: Thing): void {
  thing.state = 'worn';
  thing.velocity = vec(0, 0, 0);
  things.worn = thing;
}

/** Takes what is worn off the head, into the hands, if they are free. */
export function takeOff(things: Things): Thing | undefined {
  const thing = things.worn;
  if (!thing || things.held) return undefined;
  things.worn = undefined;
  pickUp(things, thing);
  return thing;
}

/** Sends what is worn or held, and has a place of its own, back to that place. */
export function sendHome(things: Things): void {
  for (const thing of [things.worn, things.held]) {
    if (!thing?.home) continue;
    if (things.worn === thing) things.worn = undefined;
    if (things.held === thing) things.held = undefined;
    Object.assign(thing, { at: thing.home, velocity: vec(0, 0, 0), state: 'resting' });
  }
}

/**
 * Puts down what is held where the eye looks, if that is the top of something within reach; otherwise lets it drop from
 * just in front of the eye. Says which.
 */
export function putDown(things: Things, cast: Cast, eye: Vec, way: Vec, yaw: number): 'put' | 'dropped' | undefined {
  const thing = things.held;
  if (!thing) return undefined;
  things.held = undefined;
  thing.yaw = yaw;
  const hit = cast(eye, way, HAND_REACH);
  if (hit && hit.ny > 0.7) {
    thing.at = add(eye, way, hit.distance);
    thing.state = 'resting';
    return 'put';
  }
  thing.at = add(eye, way, Math.min(metres(0.5), (hit?.distance ?? Infinity) - metres(0.1)));
  thing.velocity = vec(0, 0, 0);
  thing.state = 'moving';
  return 'dropped';
}

/** A gentle throw: the way the eye looks, and a little up. */
export function throwHeld(things: Things, eye: Vec, way: Vec, yaw: number): Thing | undefined {
  const thing = things.held;
  if (!thing) return undefined;
  things.held = undefined;
  thing.yaw = yaw;
  thing.at = add(add(eye, way, metres(0.3)), vec(0, -THING_SIZES[thing.kind].height / 2, 0));
  thing.velocity = add(scale(way, THROW_SPEED), vec(0, THROW_LIFT, 0));
  thing.state = 'moving';
  return thing;
}

/**
 * Lets `seconds` pass for the things that move: they fall, rest on what they land on, and bounce off walls, losing most
 * of their pace. A thing is followed by the middle of its foot, so it can go a little into a wall before it bounces.
 */
export function moveThings(things: Things, seconds: number, cast: Cast): void {
  const steps = Math.max(1, Math.ceil(seconds / FLIGHT_STEP));
  const dt = seconds / steps;
  const lost = new Set<Thing>();
  for (const thing of things.all) {
    for (let i = 0; i < steps && thing.state === 'moving'; i++) {
      const move = vec(thing.velocity.x * dt, thing.velocity.y * dt - 0.5 * GRAVITY * dt * dt, thing.velocity.z * dt);
      const far = length(move);
      const hit = far > 0 ? cast(thing.at, unit(move), far) : undefined;
      if (!hit) {
        thing.at = add(thing.at, move);
        thing.velocity = vec(thing.velocity.x, thing.velocity.y - GRAVITY * dt, thing.velocity.z);
        if (thing.at.y < LOWEST) {
          lost.add(thing);
          break;
        }
        continue;
      }
      const point = add(thing.at, unit(move), hit.distance);
      const normal = vec(hit.nx, hit.ny, hit.nz);
      if (hit.ny > 0.6) {
        thing.at = point;
        thing.velocity = vec(0, 0, 0);
        thing.state = 'resting';
        break;
      }
      // Off a wall, or the underside of something: back the way it came, more slowly.
      const into = dot(thing.velocity, normal);
      thing.velocity = scale(add(thing.velocity, normal, -2 * into), BOUNCE);
      thing.at = add(point, normal, metres(0.01));
    }
  }
  if (lost.size) things.all.splice(0, things.all.length, ...things.all.filter((thing) => !lost.has(thing)));
}
