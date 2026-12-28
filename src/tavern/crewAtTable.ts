// The four at the table: how each sits, where its paws are and what it looks at, second by second. Plain numbers, made only of
// what any of the crew can do (`Pose` in src/crew/motion.ts), so that other models can take their seats.
import type { Animal } from '../crew/animal';
import type { Limb, Moment, Pose } from '../crew/motion';
import { createRng, type Rng } from '../rng';
import { SAT_ON } from './chair';
import { CANDLE, PLAN, SEATS, TABLE, type Place } from './places';

export type Sitter = 'fox' | 'mouse' | 'bat' | 'dachshund';
export const SITTERS: readonly Sitter[] = ['fox', 'mouse', 'bat', 'dachshund'];

export interface Seat {
  /** Where its hips are, in metres. */
  readonly at: Place;
  /** The way it faces, as a yaw: 0 is away from the viewer, and it grows to the left. */
  readonly facing: number;
  /** The clip it sits by, where it has one of its own. The bat's goes with a chair (`chair.ts`). */
  readonly clip?: string;
  /** Where its left and right paws rest, if on anything. */
  readonly paws: readonly [Place | undefined, Place | undefined];
}

const towards = ([x, z]: readonly number[], [toX, toZ]: readonly number[]) => Math.atan2(x - toX, z - toZ);
const top = TABLE.top + 0.03;
/** The height of an animal's hips over its seat. */
const SAT = 0.07;
/** Where the bat's hips are: beyond the table, between the mouse and the dachshund. */
const ASTRIDE = [0.41, -1.07] as const;

export const SEAT_OF: Readonly<Record<Sitter, Seat>> = {
  // Leaning in from its chair, one paw on the plan to point the way, one on the table's edge, its brush curled round the chair to where it is seen.
  fox: { at: [SEATS.fox.at[0], SEATS.fox.high + SAT, SEATS.fox.at[1]], facing: towards(SEATS.fox.at, [0.1, 0.95]), paws: [[-0.6, top, -0.24], [-0.41, top, 0.08]] },
  // Up on a cask, both paws on the table's edge to see over.
  mouse: { at: [SEATS.mouse.at[0], SEATS.mouse.high + SAT + 0.02, SEATS.mouse.at[1]], facing: towards(SEATS.mouse.at, [0.05, 0.5]), paws: [[-0.14, top, -0.66], [-0.48, top, -0.58]] },
  // Astride a chair turned round, his arms on its back and that against the table's edge. He is not in places.json, for the pictures of the rooms have nothing of his.
  bat: { at: [ASTRIDE[0], SAT_ON.up, ASTRIDE[1]], facing: towards(ASTRIDE, [0.08, 0.3]), clip: 'astride', paws: [undefined, undefined] },
  dachshund: { at: [SEATS.dachshund.at[0], SEATS.dachshund.high + SAT, SEATS.dachshund.at[1]], facing: towards(SEATS.dachshund.at, [-0.1, 0.5]), paws: [[0.6, top, 0.12], [0.63, top, -0.22]] },
};

/** What there is to look at besides each other. */
const SHEET: Place = [PLAN.at[0], TABLE.top, PLAN.at[1]];

/** Who, or what, one of them is looking at. */
export type Regard = Sitter | 'plan' | 'candle' | 'viewer';
export interface Looking { readonly at: Regard; readonly since: number }

/** How long each looks at one thing, in seconds, and what it likes to look at: a mouse's eyes are everywhere. */
const EYES: Readonly<Record<Sitter, { stays: readonly [number, number]; likes: readonly (readonly [Regard, number])[] }>> = {
  fox: { stays: [4, 9], likes: [['plan', 9], ['dachshund', 2], ['mouse', 2], ['bat', 1], ['candle', 1], ['viewer', 0.6]] },
  mouse: { stays: [1.1, 3.2], likes: [['plan', 9], ['fox', 2], ['bat', 1.5], ['dachshund', 1.5], ['candle', 1], ['viewer', 0.6]] },
  bat: { stays: [3, 7], likes: [['plan', 10], ['mouse', 2], ['fox', 1.5], ['dachshund', 1.5], ['viewer', 0.7]] },
  dachshund: { stays: [4, 8], likes: [['plan', 10], ['fox', 2], ['bat', 1], ['mouse', 1], ['candle', 1.5]] },
};

/** How they are: over the plan, back with the loot, or back with nothing. */
export type Mood = 'planning' | 'glad' | 'sorry';

/** Whom each looks at as time goes on. While one of them is spoken to, by the narrator, that one looks up at the viewer, and most of the others at them. */
export function createRegards(seed: number, present: readonly Sitter[] = SITTERS) {
  const rng: Rng = createRng(seed);
  const now = Object.fromEntries(SITTERS.map((who) => [who, { at: 'plan' as Regard, since: 0, until: 9 + rng() * 6 }])) as Record<Sitter, { at: Regard; since: number; until: number }>;
  // To begin with, all of them are bent over the plan.
  let addressed: Sitter | undefined;
  let mood: Mood = 'planning';
  const isThere = (what: Regard) => !SITTERS.includes(what as Sitter) || present.includes(what as Sitter);
  const choose = (who: Sitter): Regard => {
    if (addressed === who) return 'viewer';
    if (addressed && rng() < 0.75) return addressed;
    // With nothing to show for it, nobody meets another's eye.
    if (mood === 'sorry') return rng() < 0.75 ? 'plan' : 'candle';
    const likes = EYES[who].likes.filter(([what]) => what !== now[who].at && isThere(what));
    let left = rng() * likes.reduce((sum, [, much]) => sum + much, 0);
    return (likes.find(([, much]) => (left -= much) <= 0) ?? likes[0])[0];
  };
  return {
    get addressed() { return addressed; },
    address(who: Sitter | undefined, time: number) {
      addressed = who && isThere(who) ? who : undefined;
      // They turn one after another, not as one; whoever it is, first.
      for (const one of present) now[one].until = Math.min(now[one].until, one === addressed ? time : time + 0.15 + rng() * 0.7);
    },
    feel(next: Mood) { mood = next;
    },
    advance(time: number) {
      for (const who of present) {
        if (time < now[who].until) continue;
        const [least, most] = EYES[who].stays;
        now[who] = { at: choose(who), since: time, until: time + least + rng() * (most - least) };
      }
    },
    of: (who: Sitter): Looking => now[who],
  };
}

/** Where a regard is: `heads` are where their heads are now. */
export const placeOf = (what: Regard, heads: Readonly<Record<Sitter, Place>>, viewer: Place): Place =>
  what === 'plan' ? SHEET : what === 'candle' ? CANDLE : what === 'viewer' ? viewer : heads[what];

const limb = (swing: number, spread: number, bend: number): Limb => ({ swing, spread, bend });
const wave = (time: number, every: number, from = 0) => Math.sin(((time + from) / every) * 2 * Math.PI);
/** From 0 to 1 and back, for `lasts` seconds in every `every`. */
const nowAndThen = (time: number, every: number, lasts: number, from = 0) => {
  const into = (((time + from) % every) + every) % every;
  return into < lasts ? Math.sin((into / lasts) * Math.PI) ** 2 : 0;
};

const STILL: Pose = {
  bob: 0, lean: 0, roll: 0, twist: 0, breath: 0, head: { pitch: 0, yaw: 0, roll: 0 },
  arms: [limb(0.5, 0.1, 0.9), limb(0.5, 0.1, 0.9)], legs: [limb(1.45, 0.12, 1.45), limb(1.45, 0.12, 1.45)],
  tail: { sway: 0, lift: 0.4, curl: 0.2 }, ears: [{ back: 0, turn: 0 }, { back: 0, turn: 0 }],
  cloak: 0, bow: 0, bowPitch: 0, grip: { wall: 0, ceiling: 0, rope: 0 }, fidget: 0,
};
const twitch = (time: number, from: number) => ({ back: 0.35 * nowAndThen(time, 5.7, 0.25, from), turn: 0.12 * wave(time, 7.3, from) });

/** How one of them sits at a time, all but its paws, which are put where they rest, and its head, which looks at something. */
export function sitting(who: Sitter, animal: Animal, time: number, mood: Mood = 'planning'): Pose {
  const pose = atWork(who, animal, time);
  if (mood === 'planning') return pose;
  if (mood === 'glad') return { ...pose, bob: pose.bob + 0.018 * nowAndThen(time, 2.6, 0.9, SITTERS.indexOf(who) * 0.7) };
  // Sunk in on themselves, ears down; but the paws stay on the table, so not by much.
  const drooped = pose.ears.map(({ turn }) => ({ back: 0.75, turn })) as unknown as Pose['ears'];
  return { ...pose, ears: drooped, bob: -0.015, lean: pose.lean + 0.05 };
}

function atWork(who: Sitter, animal: Animal, time: number): Pose {
  const breath = wave(time, { fox: 4.4, mouse: 2.1, bat: 3.3, dachshund: 5.2 }[who]);
  const base: Pose = { ...STILL, breath, ears: [twitch(time, 0), twitch(time, 2.9)] };
  // Its own small ways of standing still, which are as good sitting.
  const moment: Moment = { time, move: 0, jog: 0, rest: 1, angle: 0, falling: 0, crouched: 0 };
  const own = animal.habits.own?.(base, moment) ?? base;
  const kept = { arms: base.arms, legs: base.legs, bob: 0 };
  switch (who) {
    case 'fox': return { ...own, ...kept, lean: (animal.model ? 0.29 : 0.27) + 0.02 * wave(time, 11), roll: -0.05, twist: animal.model ? 0.85 : 0.5, legs: [limb(1.3, 0.2, 1.1), limb(1.5, 0.05, 1.3)], tail: { sway: 1.4 + 0.1 * wave(time, 5.3), lift: 1, curl: 0.52 + 0.1 * wave(time, 3.1) }, cloak: 0.05 };
    // It leans over the table, and bobs up now and then to see better.
    case 'mouse': return { ...own, ...kept, lean: 0.4 + 0.05 * wave(time, 6.1) - 0.12 * nowAndThen(time, 9, 1.4), bob: 0.02 * nowAndThen(time, 9, 1.4), legs: [limb(1.2, 0.2, 1.9), limb(1.2, 0.2, 1.9)], tail: { sway: 0.5 + 0.2 * wave(time, 3.9), lift: -0.55, curl: 0.16 + 0.06 * wave(time, 2.7) } };
    // This is the plain one's; the other sits by his clip.
    case 'bat': return { ...own, ...kept, bob: 0, lean: 0.3, arms: [limb(0.9, 0.1, 1.1), limb(0.9, 0.1, 1.1)], legs: [limb(1.3, 0.5, 1.4), limb(1.3, 0.5, 1.4)], cloak: 0.05 };
    // Its head is heavy: it sinks, and comes up with a start.
    case 'dachshund': return { ...own, ...kept, lean: 0.17 + 0.02 * wave(time, 9.7), legs: [limb(1.4, 0.25, 1.3), limb(1.4, 0.25, 1.3)] };
  }
}

/** Radians the dachshund's head has sunk by, as it nods off, once in half a minute: slowly down, and up with a start. */
export function nodding(time: number): number {
  const into = (time + 12) % 31;
  if (into < 6) return 0.55 * (into / 6) ** 2;
  if (into < 7.4) return 0.55 + 0.03 * Math.sin(into * 4);
  return into < 7.75 ? 0.55 * (1 - (into - 7.4) / 0.35) - 0.12 * Math.sin(((into - 7.4) / 0.35) * Math.PI) : 0;
}

/** What its face shows, for one that can show anything: a little sly over a plan, pricked up when it is spoken to, and a blink. */
export function faceOf(who: Sitter, time: number, how: Mood | 'addressed', yawns = 0): Readonly<Record<string, number>> {
  if (yawns > 0 && how !== 'addressed') return { speak: 1.25 * yawns, blink: yawns };
  const from = SITTERS.indexOf(who) * 1.7;
  const blink = Math.max(nowAndThen(time, 4.3, 0.19, from), nowAndThen(time, 11.9, 0.19, from));
  const keen = nowAndThen(time, 17, 5, from);
  switch (how) {
    case 'planning': return { sly: 0.55 * (1 - keen), alert: 0.4 * keen, blink };
    case 'addressed': return { alert: 0.6, blink };
    case 'glad': return { delighted: 0.7 + 0.25 * keen, blink: 0.3 * blink };
    case 'sorry': return { afraid: 0.45, blink };
  }
}
