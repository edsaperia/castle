// A castle's machines, as plain data (docs/MACHINES.md): parts, each in its place, and which of them drives which. Nothing
// here knows of drawings, of puzzles or of the heist: those ask it.
import type { Vec } from '../clatter/clatter';

/** What goes from one part to the next. */
export type Flow = 'turning' | 'pulling' | 'water' | 'heat' | 'smoke' | 'sound';

/**
 * Every kind of part there is, with what it gives when it goes. They are shared by all the machines, and each is to be of
 * use in at least two castles. `works` is what a machine is for, which the castle has already: a drawbridge, a grille.
 */
export const PART_KINDS = {
  weight: 'pulling', 'water wheel': 'turning', treadwheel: 'turning', fire: 'heat', flue: 'smoke',
  cog: 'turning', pendulum: 'turning', shaft: 'turning', drum: 'pulling', pulley: 'pulling', lever: 'pulling',
  sluice: 'water', pipe: 'water', basin: 'water',
  bell: 'sound', hands: 'turning', works: undefined,
} as const satisfies Record<string, Flow | undefined>;
export type PartKind = keyof typeof PART_KINDS;

/** Why a part does not go: a piece of it is gone, it is broken, something is stuck in it, or it is shut. Each is for a puzzle to mend. */
export type Fault = 'missing' | 'broken' | 'jammed' | 'shut';
/** What one sees of a part: `broken` is any fault but shut. */
export type PartState = 'going' | 'still' | 'broken' | 'shut';

export interface Part {
  /** Its name in its machine: *great wheel*. */
  readonly id: string;
  readonly kind: PartKind;
  /** The room it is in, or null in the open. */
  readonly room: string | null;
  /** Its middle, in the drawing's coordinates. */
  readonly at: Vec;
  /** The way it faces, as a turn about the upright, 0 being z: a wheel's axle points there. */
  readonly yaw: number;
  /** From its middle to its edge, or its length for a shaft, a pipe or a rope, in grid units. */
  readonly size: number;
  /** For what goes from one place to another, as a rope or a pipe: where it comes from. `at` is its end. */
  readonly to?: Vec;
  /** For a kind that comes in several: which. For `works`, what the castle has: *drawbridge*. */
  readonly what?: string;
  /** For a clock's train, which of Mouse's clockworks it is (`src/minigames/cogs/works.ts`). */
  readonly works?: { readonly round: 1 | 2 | 3 | 4 | 5; readonly seed: number };
  /** What it gives, where that is not what its kind gives: a drum that a weight pulls round gives turning. */
  readonly gives?: Flow;
  /** How far what it moves goes, in grid units: a weight down, a rope up. */
  readonly reach?: number;
  /** What it wants of the parts that drive it. Without any, it goes by itself: a weight, a fire. */
  readonly needs?: readonly Flow[];
  /** The parts that drive it. It goes only while all of them do. */
  readonly by?: readonly string[];
  /** Seconds until it answers to what drives it, so that a change can be followed along the machine. */
  readonly after?: number;
  /** How far it moves in a second once it goes, and which way: in radians, or a share of its whole way if it has `ends`. */
  readonly rate: number;
  /** It moves from 0 to 1 and stays there: a bridge that comes down, a basin that fills. */
  readonly ends?: true;
  /** While it does not go it moves back so much in a second: a basin that empties. Only for one with `ends`. */
  readonly back?: number;
  /** It goes to and fro between its ends for as long as it is driven, waiting so many seconds at each: a dumb waiter. Only for one with `ends`. */
  readonly rests?: number;
  /** Where its movement begins: 0 unless this is said. */
  readonly starts?: number;
  /** What is wrong with it as one finds the castle. */
  readonly fault?: Fault;
}

export interface Machine {
  /** Its name, once in a castle: *clock*. */
  readonly name: string;
  readonly parts: readonly Part[];
}

/** What is wrong with a machine as it is written down, one line for each. */
export function machineRefusals({ name, parts }: Machine): string[] {
  const found: string[] = [];
  const byId = new Map(parts.map((part) => [part.id, part]));
  if (!parts.length) found.push(`The ${name} has no parts.`);
  if (byId.size < parts.length) found.push(`Two parts of the ${name} have the same name.`);
  for (const { id, needs = [], by = [], back, rests, ends, rate, starts = 0 } of parts) {
    const drivers = by.map((one) => byId.get(one));
    for (const one of by) if (!byId.has(one)) found.push(`The ${id} is driven by the ${one}, which is not there.`);
    for (const need of needs) if (!drivers.some((one) => one && (one.gives ?? PART_KINDS[one.kind]) === need)) found.push(`The ${id} needs ${need}, and nothing gives it.`);
    if (by.length && !needs.length) found.push(`The ${id} is driven, and does not say what it needs.`);
    if (back !== undefined && !ends) found.push(`The ${id} goes back, and has no ends.`);
    if (rests !== undefined && (!ends || back !== undefined || rests < 0)) found.push(`The ${id} goes to and fro, and has no ends, or goes back by itself.`);
    if (ends && (rate < 0 || starts < 0 || starts > 1)) found.push(`The ${id} goes from 0 to 1, and not so.`);
  }
  if (!found.length && drivenOrder(parts).length < parts.length) found.push(`The ${name} drives itself.`);
  return found;
}

/** The parts with each after all that drive it. Those in a ring are left out. */
export function drivenOrder(parts: readonly Part[]): Part[] {
  const order: Part[] = [];
  const done = new Set<string>();
  for (let left = [...parts]; left.length; ) {
    const next = left.filter(({ by = [] }) => by.every((one) => done.has(one)));
    if (!next.length) break;
    for (const part of next) { order.push(part); done.add(part.id); }
    left = left.filter((part) => !next.includes(part));
  }
  return order;
}
